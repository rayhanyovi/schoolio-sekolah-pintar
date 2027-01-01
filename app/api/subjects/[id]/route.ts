import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  isMockEnabled,
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { orConflict } from "@/lib/unique";
import { mockSubjects } from "@/lib/mockData";
import { removeSubject } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

const toStringIdList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    ids.push(trimmed);
  }
  return ids;
};

export async function GET(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [
    ROLES.ADMIN,
    ROLES.TEACHER,
    ROLES.STUDENT,
    ROLES.PARENT,
  ]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  if (isMockEnabled()) {
    const item = mockSubjects.find((row) => row.id === routeParams.id);
    if (!item) return jsonError("NOT_FOUND", "Mata pelajaran tidak ditemukan", 404);
    return jsonOk(item);
  }

  const row = await prisma.subject.findFirst({
    where: { id: routeParams.id, schoolId },
    include: {
      teachers: { include: { teacher: true } },
      classes: true,
      majors: { include: { major: { select: { id: true, code: true } } } },
    },
  });
  if (!row) return jsonError("NOT_FOUND", "Mata pelajaran tidak ditemukan", 404);

  const data = {
    id: row.id,
    name: row.name,
    code: row.code,
    category: row.category,
    description: row.description ?? "",
    color: row.color ?? "bg-primary",
    teachers: row.teachers.map((link) => ({
      id: link.teacherId,
      name: link.teacher.name,
    })),
    classIds: row.classes.map((link) => link.classId),
    majorIds: row.majors.map((link) => link.majorId),
    majorCodes: row.majors.map((link) => link.major.code),
    appliesToAllMajors: row.appliesToAllMajors,
    hoursPerWeek: row.hoursPerWeek,
  };

  return jsonOk(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existingSubject = await prisma.subject.findFirst({
    where: { id: routeParams.id, schoolId },
    select: { id: true, appliesToAllMajors: true },
  });
  if (!existingSubject) {
    return jsonError("NOT_FOUND", "Mata pelajaran tidak ditemukan", 404);
  }
  if (Array.isArray(body.teacherIds) && body.teacherIds.length) {
    const teacherCount = await prisma.user.count({
      where: {
        id: { in: body.teacherIds },
        role: ROLES.TEACHER,
        schoolId,
      },
    });
    if (teacherCount !== body.teacherIds.length) {
      return jsonError("FORBIDDEN", "Ada guru lintas sekolah", 403);
    }
  }
  if (Array.isArray(body.classIds) && body.classIds.length) {
    const classCount = await prisma.class.count({
      where: {
        id: { in: body.classIds },
        schoolId,
      },
    });
    if (classCount !== body.classIds.length) {
      return jsonError("FORBIDDEN", "Ada kelas lintas sekolah", 403);
    }
  }
  const hasMajorIdsPayload = Array.isArray(body.majorIds);
  const majorIds = hasMajorIdsPayload ? toStringIdList(body.majorIds) : [];
  if (majorIds.length) {
    const majorCount = await prisma.major.count({
      where: {
        id: { in: majorIds },
        schoolId,
      },
    });
    if (majorCount !== majorIds.length) {
      return jsonError("FORBIDDEN", "Ada jurusan lintas sekolah", 403);
    }
  }
  const hasAppliesPayload = typeof body.appliesToAllMajors === "boolean";
  const appliesToAllMajors = hasAppliesPayload
    ? (body.appliesToAllMajors as boolean)
    : hasMajorIdsPayload
    ? majorIds.length === 0
    : existingSubject.appliesToAllMajors;
  if (!appliesToAllMajors && hasMajorIdsPayload && majorIds.length === 0) {
    return jsonError(
      "VALIDATION_ERROR",
      "Pilih minimal satu jurusan atau aktifkan semua jurusan"
    );
  }
  const row = await orConflict(() => prisma.subject.update({
    where: { id: routeParams.id },
    data: {
      name: body.name,
      code: body.code,
      category: body.category,
      description: body.description,
      color: body.color,
      hoursPerWeek: body.hoursPerWeek,
      appliesToAllMajors,
    },
  }), `Kode ${body.code} sudah dipakai mata pelajaran lain.`);
  if (row instanceof Response) return row;

  if (Array.isArray(body.teacherIds)) {
    await prisma.subjectTeacher.deleteMany({ where: { subjectId: row.id } });
    if (body.teacherIds.length) {
      await prisma.subjectTeacher.createMany({
        data: body.teacherIds.map((teacherId: string) => ({
          subjectId: row.id,
          teacherId,
        })),
        skipDuplicates: true,
      });
    }
  }

  if (Array.isArray(body.classIds)) {
    await prisma.subjectClass.deleteMany({ where: { subjectId: row.id } });
    if (body.classIds.length) {
      await prisma.subjectClass.createMany({
        data: body.classIds.map((classId: string) => ({
          subjectId: row.id,
          classId,
        })),
        skipDuplicates: true,
      });
    }
  }

  if (hasMajorIdsPayload || hasAppliesPayload) {
    await prisma.subjectMajor.deleteMany({ where: { subjectId: row.id } });
    if (!appliesToAllMajors && majorIds.length) {
      await prisma.subjectMajor.createMany({
        data: majorIds.map((majorId) => ({
          subjectId: row.id,
          majorId,
        })),
        skipDuplicates: true,
      });
    }
  }

  const finalSubject = await prisma.subject.findUnique({
    where: { id: row.id },
    include: {
      teachers: { include: { teacher: true } },
      classes: true,
      majors: { include: { major: { select: { id: true, code: true } } } },
    },
  });
  if (!finalSubject) return jsonError("NOT_FOUND", "Mata pelajaran tidak ditemukan", 404);

  const data = {
    id: finalSubject.id,
    name: finalSubject.name,
    code: finalSubject.code,
    category: finalSubject.category,
    description: finalSubject.description ?? "",
    color: finalSubject.color ?? "bg-primary",
    teachers: finalSubject.teachers.map((link) => ({
      id: link.teacherId,
      name: link.teacher.name,
    })),
    classIds: finalSubject.classes.map((link) => link.classId),
    majorIds: finalSubject.appliesToAllMajors
      ? []
      : finalSubject.majors.map((link) => link.majorId),
    majorCodes: finalSubject.appliesToAllMajors
      ? []
      : finalSubject.majors.map((link) => link.major.code),
    appliesToAllMajors: finalSubject.appliesToAllMajors,
    hoursPerWeek: finalSubject.hoursPerWeek,
  };

  return jsonOk(data);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const routeParams = await params;
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const existingSubject = await prisma.subject.findFirst({
    where: { id: routeParams.id, schoolId },
    select: { id: true },
  });
  if (!existingSubject) {
    return jsonError("NOT_FOUND", "Mata pelajaran tidak ditemukan", 404);
  }
  const refused = await removeSubject(routeParams.id);
  if (refused) return refused;
  return jsonOk({ id: routeParams.id });
}
