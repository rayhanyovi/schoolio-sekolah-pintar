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
import { recordAudit } from "@/lib/audit";
import {
  canTeacherWriteAttendance,
  needsAdminAttendanceOverride,
} from "@/lib/attendance-policy";
import { notifyAbsence } from "@/lib/attendance-notices";
import { ROLES } from "@/lib/constants";
import { AttendanceStatus } from "@prisma/client";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existing = await prisma.attendanceRecord.findFirst({
    where: { id: routeParams.id, session: { class: { schoolId } } },
    include: {
      session: {
        select: {
          classId: true,
          subjectId: true,
          status: true,
          teacherId: true,
          takenByTeacherId: true,
          date: true,
          id: true,
        },
      },
    },
  });
  if (!existing) return jsonError("NOT_FOUND", "Catatan absensi tidak ditemukan", 404);
  if (auth.role === ROLES.TEACHER) {
    const canManage =
      existing.session.teacherId === auth.userId ||
      existing.session.takenByTeacherId === auth.userId;
    if (!canManage) {
      return jsonError("FORBIDDEN", "Kamu tidak bisa mengubah catatan ini", 403);
    }
    const canWriteCurrentSession = canTeacherWriteAttendance(
      existing.session.status,
      existing.session.date
    );
    if (!canWriteCurrentSession) {
      return jsonError(
        "FORBIDDEN",
        "Periode edit absensi sudah ditutup untuk guru",
        403
      );
    }
  }

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const nextStatus =
    typeof body.status === "string" ? body.status : undefined;
  if (
    nextStatus !== undefined &&
    !["PRESENT", "ABSENT", "SICK", "PERMIT"].includes(nextStatus)
  ) {
    return jsonError("VALIDATION_ERROR", "status absensi tidak valid", 400);
  }
  const overrideReason =
    typeof body.overrideReason === "string" ? body.overrideReason.trim() : "";
  const mustUseAdminOverride =
    auth.role === ROLES.ADMIN &&
    needsAdminAttendanceOverride(existing.session.status, existing.session.date);
  if (mustUseAdminOverride && !overrideReason) {
    return jsonError(
      "VALIDATION_ERROR",
      "overrideReason wajib diisi untuk edit di luar policy normal",
      400
    );
  }

  const row = await prisma.$transaction(async (tx) => {
    if (mustUseAdminOverride) {
      await tx.attendanceSession.update({
        where: { id: existing.session.id },
        data: {
          overrideReason,
          overriddenById: auth.userId,
          overriddenAt: new Date(),
        },
      });
    }

    const updated = await tx.attendanceRecord.update({
      where: { id: routeParams.id },
      data: {
        status: nextStatus as AttendanceStatus | undefined,
        note: body.note as string | null | undefined,
      },
    });

    const becameAbsent =
      existing.status !== "ABSENT" && updated.status === "ABSENT";
    if (becameAbsent) {
      await notifyAbsence(
        tx,
        existing.session.id,
        [existing.studentId],
        auth.userId,
      );
    }

    if (mustUseAdminOverride) {
      await recordAudit(
        auth,
        {
          action: "ATTENDANCE_RECORD_OVERRIDE",
          entityType: "AttendanceRecord",
          entityId: updated.id,
          reason: overrideReason,
          beforeData: {
            status: existing.status,
            note: existing.note,
          },
          afterData: {
            status: updated.status,
            note: updated.note,
          },
          metadata: {
            sessionId: existing.session.id,
            studentId: existing.studentId,
          },
        },
        tx
      );
    }

    return updated;
  });
  return jsonOk(row);
}
