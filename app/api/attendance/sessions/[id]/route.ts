import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { canTeacherManageSubjectClass } from "@/lib/authz";
import { recordAudit } from "@/lib/audit";
import {
  canTeacherWriteAttendance,
  needsAdminAttendanceOverride,
} from "@/lib/attendance-policy";
import { buildAttendanceSessionKey } from "@/lib/attendance-session-key";
import { notifySubstitute } from "@/lib/attendance-notices";
import { ROLES } from "@/lib/constants";
import { rejectForeignReferences } from "@/lib/school-scope";
import { AttendanceSessionStatus, Prisma } from "@prisma/client";
import { removeAttendanceSession } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

const canTeacherManageSession = async (
  teacherId: string,
  schoolId: string,
  session: {
    teacherId: string | null;
    takenByTeacherId: string | null;
    subjectId: string;
    classId: string;
  }
) => {
  if (session.teacherId === teacherId || session.takenByTeacherId === teacherId) {
    return true;
  }
  return canTeacherManageSubjectClass(
    teacherId,
    session.subjectId,
    schoolId,
    session.classId
  );
};

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  const row = await prisma.attendanceSession.findFirst({
    where: { id, class: { schoolId } },
    include: {
      class: true,
      subject: true,
      teacher: true,
      takenBy: true,
      records: true,
    },
  });
  if (!row) return jsonError("NOT_FOUND", "Sesi absensi tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSession(auth.userId, schoolId, row);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Kamu tidak memiliki akses ke sesi ini", 403);
    }
  }
  return jsonOk(row);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const existing = await prisma.attendanceSession.findFirst({
    where: { id, class: { schoolId } },
    select: {
      id: true,
      sessionKey: true,
      classId: true,
      subjectId: true,
      status: true,
      teacherId: true,
      takenByTeacherId: true,
      overriddenById: true,
      overrideReason: true,
      overriddenAt: true,
      lockedAt: true,
      finalizedAt: true,
      scheduleId: true,
      date: true,
      startTime: true,
      endTime: true,
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Sesi absensi tidak ditemukan", 404);
  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const requestedStatus = typeof body.status === "string" ? body.status : undefined;
  if (
    requestedStatus !== undefined &&
    !["OPEN", "LOCKED", "FINALIZED"].includes(requestedStatus)
  ) {
    return jsonError("VALIDATION_ERROR", "Status tidak valid", 400);
  }

  if (auth.role === ROLES.TEACHER) {
    const canManageCurrent = await canTeacherManageSession(
      auth.userId,
      schoolId,
      existing
    );
    if (!canManageCurrent) {
      return jsonError("FORBIDDEN", "Kamu tidak bisa mengubah sesi ini", 403);
    }
    if (
      requestedStatus !== undefined &&
      requestedStatus !== "LOCKED"
    ) {
      return jsonError(
        "FORBIDDEN",
        "Guru hanya dapat mengubah status sesi menjadi LOCKED",
        403
      );
    }
    const canWriteCurrentSession = canTeacherWriteAttendance(
      existing.status,
      existing.date
    );
    const isLockAction = requestedStatus === "LOCKED";
    if (!canWriteCurrentSession && !isLockAction) {
      return jsonError(
        "FORBIDDEN",
        "Periode edit absensi sudah ditutup untuk guru",
        403
      );
    }

    const nextSubjectId =
      typeof body.subjectId === "string" ? body.subjectId : existing.subjectId;
    const nextClassId =
      typeof body.classId === "string" ? body.classId : existing.classId;
    const allowed = await canTeacherManageSubjectClass(
      auth.userId,
      nextSubjectId,
      schoolId,
      nextClassId
    );
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "Guru tidak memiliki akses ke kombinasi mapel/kelas ini",
        403
      );
    }
  }

  const hasSessionMutation =
    body.classId !== undefined ||
    body.subjectId !== undefined ||
    body.teacherId !== undefined ||
    body.takenByTeacherId !== undefined ||
    body.scheduleId !== undefined ||
    body.date !== undefined ||
    body.startTime !== undefined ||
    body.endTime !== undefined ||
    requestedStatus !== undefined;
  const overrideReason =
    typeof body.overrideReason === "string" ? body.overrideReason.trim() : "";
  const mustUseAdminOverride =
    auth.role === ROLES.ADMIN &&
    hasSessionMutation &&
    needsAdminAttendanceOverride(existing.status, existing.date);
  if (mustUseAdminOverride && !overrideReason) {
    return jsonError(
      "VALIDATION_ERROR",
      "overrideReason wajib diisi untuk edit di luar policy normal",
      400
    );
  }

  const nextDate =
    body.date !== undefined ? new Date(body.date) : existing.date;
  if (Number.isNaN(nextDate.getTime())) {
    return jsonError("VALIDATION_ERROR", "Tanggal tidak valid");
  }
  const nextClassId =
    typeof body.classId === "string" ? body.classId : existing.classId;
  const nextSubjectId =
    typeof body.subjectId === "string" ? body.subjectId : existing.subjectId;
  const [classRow, subject] = await Promise.all([
    prisma.class.findFirst({
      where: { id: nextClassId, schoolId },
      select: { id: true },
    }),
    prisma.subject.findFirst({
      where: { id: nextSubjectId, schoolId },
      select: { id: true },
    }),
  ]);
  if (!classRow || !subject) {
    return jsonError(
      "FORBIDDEN",
      "Kelas atau mapel tidak valid untuk sekolah ini",
      403
    );
  }
  const nextScheduleId =
    body.scheduleId !== undefined ? body.scheduleId : existing.scheduleId;
  const nextStartTime =
    body.startTime !== undefined ? body.startTime : existing.startTime;
  const nextEndTime = body.endTime !== undefined ? body.endTime : existing.endTime;
  const referenceError = await rejectForeignReferences(schoolId, {
    teacherIds:
      auth.role === ROLES.ADMIN ? [body.teacherId, body.takenByTeacherId] : [],
    scheduleIds: [body.scheduleId],
  });
  if (referenceError) return referenceError;

  const nextSessionKey = buildAttendanceSessionKey({
    classId: nextClassId,
    subjectId: nextSubjectId,
    date: nextDate,
    scheduleId: nextScheduleId ?? null,
    startTime: nextStartTime ?? null,
    endTime: nextEndTime ?? null,
  });
  const now = new Date();
  const nextStatus = (requestedStatus ?? existing.status) as AttendanceSessionStatus;
  const nextLockedAt =
    requestedStatus === "OPEN"
      ? null
      : requestedStatus === "LOCKED" || requestedStatus === "FINALIZED"
        ? existing.lockedAt ?? now
        : existing.lockedAt;
  const nextFinalizedAt =
    requestedStatus === "OPEN" || requestedStatus === "LOCKED"
      ? null
      : requestedStatus === "FINALIZED"
        ? existing.finalizedAt ?? now
        : existing.finalizedAt;

  try {
    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceSession.update({
        where: { id },
        data: {
          sessionKey: nextSessionKey,
          status: nextStatus,
          classId: nextClassId,
          subjectId: nextSubjectId,
          teacherId:
            auth.role === ROLES.ADMIN
              ? body.teacherId
              : body.teacherId !== undefined
                ? auth.userId
                : undefined,
          takenByTeacherId:
            auth.role === ROLES.ADMIN
              ? body.takenByTeacherId
              : body.takenByTeacherId !== undefined
                ? auth.userId
                : undefined,
          scheduleId: body.scheduleId,
          date: body.date ? new Date(body.date) : undefined,
          startTime: body.startTime,
          endTime: body.endTime,
          lockedAt: nextLockedAt,
          finalizedAt: nextFinalizedAt,
          overrideReason: mustUseAdminOverride ? overrideReason : undefined,
          overriddenById: mustUseAdminOverride ? auth.userId : undefined,
          overriddenAt: mustUseAdminOverride ? now : undefined,
        },
      });

      if (
        updated.takenByTeacherId &&
        updated.takenByTeacherId !== updated.teacherId &&
        updated.takenByTeacherId !== existing.takenByTeacherId &&
        updated.takenByTeacherId !== auth.userId
      ) {
        await notifySubstitute(tx, updated.id, updated.takenByTeacherId, auth.userId);
      }

      if (mustUseAdminOverride) {
        await recordAudit(
          auth,
          {
            action: "ATTENDANCE_SESSION_OVERRIDE",
            entityType: "AttendanceSession",
            entityId: updated.id,
            reason: overrideReason,
            beforeData: {
              status: existing.status,
              date: existing.date,
              startTime: existing.startTime,
              endTime: existing.endTime,
              classId: existing.classId,
              subjectId: existing.subjectId,
            },
            afterData: {
              status: updated.status,
              date: updated.date,
              startTime: updated.startTime,
              endTime: updated.endTime,
              classId: updated.classId,
              subjectId: updated.subjectId,
            },
          },
          tx
        );
      }

      return updated;
    });
    return jsonOk(row);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError(
        "CONFLICT",
        "Pelajaran ini sudah punya sesi absensi",
        409
      );
    }
    throw error;
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const existing = await prisma.attendanceSession.findFirst({
    where: { id, class: { schoolId } },
    select: {
      classId: true,
      subjectId: true,
      status: true,
      teacherId: true,
      takenByTeacherId: true,
      date: true,
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Sesi absensi tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER) {
    const allowed = await canTeacherManageSession(auth.userId, schoolId, existing);
    if (!allowed) {
      return jsonError("FORBIDDEN", "Kamu tidak bisa menghapus sesi ini", 403);
    }
    const canWriteCurrentSession = canTeacherWriteAttendance(
      existing.status,
      existing.date
    );
    if (!canWriteCurrentSession) {
      return jsonError(
        "FORBIDDEN",
        "Periode edit absensi sudah ditutup untuk guru",
        403
      );
    }
  }

  const refused = await removeAttendanceSession(id);
  if (refused) return refused;
  return jsonOk({ id });
}
