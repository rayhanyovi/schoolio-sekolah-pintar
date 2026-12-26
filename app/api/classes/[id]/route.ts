import { NextRequest } from "next/server";
import { countStudents } from "@/lib/class-counts";
import { findClassTwin } from "@/lib/class-twin";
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
import {
  getStudentClassId,
  listLinkedClassIdsForParent,
} from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { mockClasses } from "@/lib/mockData";
import { removeClass } from "@/lib/removal";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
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

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  if (isMockEnabled()) {
    const item = mockClasses.find((row) => row.id === id);
    if (!item) return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
    return jsonOk({ ...item, major: item.major ?? "" });
  }

  const row = await prisma.class.findFirst({
    where: { id, schoolId },
    include: { homeroomTeacher: true, academicYear: true },
  });
  if (!row) return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);

  if (auth.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(auth.userId);
    if (!ownClassId || ownClassId !== id) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke kelas ini", 403);
    }
  }

  if (auth.role === ROLES.PARENT) {
    const linkedClassIds = await listLinkedClassIdsForParent(auth.userId);
    if (!linkedClassIds.includes(id)) {
      return jsonError("FORBIDDEN", "Anda tidak memiliki akses ke kelas ini", 403);
    }
  }

  const data = {
    id: row.id,
    name: row.name,
    grade: row.grade,
    major: row.major ?? "",
    section: row.section,
    homeroomTeacher: row.homeroomTeacher?.name ?? "",
    homeroomTeacherId: row.homeroomTeacherId ?? "",
    academicYear: row.academicYear?.year ?? "",
    ...(await countStudents([row.id]))(row.id),
  };

  return jsonOk(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const parsedRequestBody = await parseJsonRecordBody(request);
  if (parsedRequestBody instanceof Response) return parsedRequestBody;
  const body = parsedRequestBody;
  const existingClass = await prisma.class.findFirst({
    where: { id, schoolId },
    select: { id: true, academicYearId: true },
  });
  if (!existingClass) {
    return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
  }
  const name = typeof body.name === "string" ? body.name.trim() : undefined;
  if (name === "") {
    return jsonError("VALIDATION_ERROR", "Nama kelas wajib diisi", 400);
  }
  if (body.grade !== undefined && !Number.isInteger(body.grade)) {
    return jsonError("VALIDATION_ERROR", "Tingkat kelas tidak valid", 400);
  }
  // Yang tidak dikirim tidak diubah.
  let academicYearId = existingClass.academicYearId;
  if (body.academicYearId || body.academicYear) {
    const year = await prisma.academicYear.findFirst({
      where: {
        schoolId,
        ...(body.academicYearId
          ? { id: body.academicYearId }
          : { year: body.academicYear }),
      },
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: { id: true },
    });
    if (!year) {
      return jsonError("FORBIDDEN", "Tahun ajaran tidak valid", 403);
    }
    academicYearId = year.id;
  }
  if (name && academicYearId) {
    const twin = await findClassTwin(schoolId, academicYearId, name, id);
    if (twin) return twin;
  }
  if (body.homeroomTeacherId) {
    const teacher = await prisma.user.findFirst({
      where: { id: body.homeroomTeacherId, role: ROLES.TEACHER, schoolId },
      select: { id: true },
    });
    if (!teacher) {
      return jsonError("FORBIDDEN", "Wali kelas tidak valid", 403);
    }
  }

  const row = await prisma.class.update({
    where: { id },
    data: {
      name,
      grade: body.grade,
      major: body.major === "" ? null : body.major,
      section: body.section,
      academicYearId,
      homeroomTeacherId: body.homeroomTeacherId,
    },
    include: { homeroomTeacher: true, academicYear: true },
  });

  const data = {
    id: row.id,
    name: row.name,
    grade: row.grade,
    major: row.major ?? "",
    section: row.section,
    homeroomTeacher: row.homeroomTeacher?.name ?? "",
    homeroomTeacherId: row.homeroomTeacherId ?? "",
    academicYear: row.academicYear?.year ?? "",
    ...(await countStudents([row.id]))(row.id),
  };

  return jsonOk(data);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { id } = await params;
  if (!id) {
    return jsonError("VALIDATION_ERROR", "id is required");
  }
  const existing = await prisma.class.findFirst({
    where: { id, schoolId },
    select: { id: true },
  });
  if (!existing) {
    return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
  }
  const refused = await removeClass(id);
  if (refused) return refused;
  return jsonOk({ id });
}
