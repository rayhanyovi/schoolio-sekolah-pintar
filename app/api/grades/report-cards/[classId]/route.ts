import { NextRequest } from "next/server";
import {
  jsonError,
  jsonOk,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import {
  buildReportCards,
  findReportClass,
  semesterLabel,
} from "@/lib/report-cards";
import { reportCardStudentListSchema } from "@/lib/schemas";

type Params = { params: Promise<{ classId: string }> };

/** Rapor satu kelas: yang sudah terbit, atau hitungan sementara kalau belum. */
export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const { classId } = await params;
  const classRow = await findReportClass(classId, schoolId);
  if (!classRow) return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
  if (
    auth.role === ROLES.TEACHER &&
    classRow.homeroomTeacherId !== auth.userId
  ) {
    return jsonError("FORBIDDEN", "Kamu bukan wali kelas ini.", 403);
  }

  const [now, published, school] = await Promise.all([
    buildReportCards(classRow),
    prisma.reportCardSnapshot.findFirst({
      where: { classId: classRow.id },
      orderBy: { publishedAt: "desc" },
    }),
    prisma.schoolProfile.findFirst({
      where: { id: schoolId },
      select: { name: true },
    }),
  ]);
  const cards = published
    ? reportCardStudentListSchema.parse(
        (published.snapshot as { students?: unknown }).students ?? []
      )
    : now.cards;

  const essence = (list: typeof cards) =>
    list
      .map((card) =>
        [
          card.studentId,
          ...card.subjects.map(
            (item) => `${item.subjectId}:${item.finalGrade.toFixed(1)}`
          ).sort(),
        ].join()
      )
      .sort()
      .join("|");

  return jsonOk({
    classId: classRow.id,
    className: classRow.name,
    schoolName: school?.name ?? "",
    semester: classRow.academicYear ? semesterLabel(classRow.academicYear) : "",
    homeroomTeacher: classRow.homeroomTeacher?.name ?? null,
    publishedAt: published?.publishedAt ?? null,
    isOutdated: Boolean(published) && essence(cards) !== essence(now.cards),
    ungraded: now.ungraded,
    cards,
  });
}
