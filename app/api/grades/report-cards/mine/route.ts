import { NextRequest } from "next/server";
import {
  jsonError,
  jsonOk,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { listLinkedStudentIds } from "@/lib/authz";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { semesterLabel } from "@/lib/report-cards";
import { reportCardStudentListSchema } from "@/lib/schemas";

/** Rapor yang sudah terbit milik siswa itu sendiri, atau anak dari orang tua ini. */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.STUDENT, ROLES.PARENT]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const requested = new URL(request.url).searchParams.get("studentId");
  const own =
    auth.role === ROLES.STUDENT
      ? [auth.userId]
      : await listLinkedStudentIds(auth.userId);
  if (requested && !own.includes(requested)) {
    return jsonError("FORBIDDEN", "Rapor ini bukan milikmu.", 403);
  }
  const studentIds = requested ? [requested] : own;

  const [profiles, stays, school] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { userId: { in: studentIds } },
      select: { classId: true },
    }),
    prisma.studentClassEnrollment.findMany({
      where: { studentId: { in: studentIds }, class: { schoolId } },
      select: { classId: true },
    }),
    prisma.schoolProfile.findFirst({
      where: { id: schoolId },
      select: { name: true },
    }),
  ]);
  const classIds = new Set(
    [...profiles, ...stays].flatMap((item) => item.classId ?? [])
  );
  const rows = await prisma.reportCardSnapshot.findMany({
    where: { classId: { in: [...classIds] }, class: { schoolId } },
    include: {
      class: {
        select: { name: true, homeroomTeacher: { select: { name: true } } },
      },
      academicYear: { select: { year: true, semester: true } },
    },
    orderBy: { publishedAt: "desc" },
  });

  const seen = new Set<string>();
  const data = rows.flatMap((row) => {
    if (seen.has(row.classId)) return [];
    seen.add(row.classId);
    // Isi rapor satu kelas penuh; yang dikirim hanya milik siswa ini.
    return reportCardStudentListSchema
      .parse((row.snapshot as { students?: unknown }).students ?? [])
      .filter((card) => studentIds.includes(card.studentId))
      .map((card) => ({
        id: row.id,
        className: row.class.name,
        schoolName: school?.name ?? "",
        semester: semesterLabel(row.academicYear),
        homeroomTeacher: row.class.homeroomTeacher?.name ?? null,
        publishedAt: row.publishedAt,
        card,
      }));
  });

  return jsonOk(data);
}
