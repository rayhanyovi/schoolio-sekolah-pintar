import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import {
  jsonError,
  jsonOk,
  parseJsonRecordBody,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { resolveAcademicYearScope } from "@/lib/academic-year-scope";
import { recordAudit } from "@/lib/audit";
import { ROLES } from "@/lib/constants";
import { createInAppNotifications } from "@/lib/notification-service";
import { prisma } from "@/lib/prisma";
import {
  buildReportCards,
  findReportClass,
  semesterLabel,
} from "@/lib/report-cards";

/** Kelas di satu semester dan kapan rapornya terbit. Wali kelas: kelasnya sendiri. */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN, ROLES.TEACHER]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const yearScopeResult = await resolveAcademicYearScope(request, { schoolId });
  if (yearScopeResult.error) return yearScopeResult.error;
  const { academicYearId, includeAllAcademicYears } = yearScopeResult.scope;
  if (!includeAllAcademicYears && !academicYearId) return jsonOk([]);

  const classes = await prisma.class.findMany({
    where: {
      schoolId,
      ...(academicYearId ? { academicYearId } : {}),
      ...(auth.role === ROLES.TEACHER
        ? { homeroomTeacherId: auth.userId }
        : {}),
    },
    select: {
      id: true,
      name: true,
      academicYearId: true,
      homeroomTeacher: { select: { name: true } },
    },
    orderBy: [{ grade: "asc" }, { name: "asc" }],
  });
  const published = await prisma.reportCardSnapshot.findMany({
    where: { classId: { in: classes.map((item) => item.id) } },
    select: { classId: true, publishedAt: true },
    orderBy: { publishedAt: "asc" },
  });
  const publishedAt = new Map(
    published.map((item) => [item.classId, item.publishedAt])
  );

  return jsonOk(
    classes.map((item) => ({
      classId: item.id,
      className: item.name,
      academicYearId: item.academicYearId,
      homeroomTeacher: item.homeroomTeacher?.name ?? null,
      publishedAt: publishedAt.get(item.id) ?? null,
    }))
  );
}

/** Menerbitkan rapor satu kelas. Terbitan lama tetap disimpan. */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth instanceof Response) return auth;
  const roleError = requireRole(auth, [ROLES.ADMIN]);
  if (roleError) return roleError;
  const schoolId = requireSchoolContext(auth);
  if (schoolId instanceof Response) return schoolId;

  const body = await parseJsonRecordBody(request);
  if (body instanceof Response) return body;
  if (typeof body.classId !== "string" || !body.classId) {
    return jsonError("VALIDATION_ERROR", "Pilih kelasnya dulu.", 400);
  }

  const classRow = await findReportClass(body.classId, schoolId);
  if (!classRow) return jsonError("NOT_FOUND", "Kelas tidak ditemukan", 404);
  const year = classRow.academicYear;
  if (!year) {
    return jsonError(
      "CONFLICT",
      "Kelas ini belum punya tahun ajaran, jadi rapornya belum bisa diterbitkan.",
      409
    );
  }

  const { cards } = await buildReportCards(classRow);
  if (!cards.some((card) => card.subjects.length > 0)) {
    return jsonError("CONFLICT", "Belum ada nilai di kelas ini.", 409);
  }

  const snapshot = {
    generatedAt: new Date().toISOString(),
    classId: classRow.id,
    academicYearId: year.id,
    semester: year.semester,
    students: cards,
  };

  const { created, isFirst } = await prisma.$transaction(async (tx) => {
    const earlier = await tx.reportCardSnapshot.count({
      where: { classId: classRow.id },
    });
    const row = await tx.reportCardSnapshot.create({
      data: {
        classId: classRow.id,
        academicYearId: year.id,
        semester: year.semester,
        publishedById: auth.userId,
        snapshot: snapshot as Prisma.InputJsonValue,
      },
    });
    await recordAudit(
      auth,
      {
        action: "REPORT_CARD_SNAPSHOT_PUBLISHED",
        entityType: "ReportCardSnapshot",
        entityId: row.id,
        beforeData: null,
        afterData: {
          id: row.id,
          classId: row.classId,
          academicYearId: row.academicYearId,
          semester: row.semester,
          publishedById: row.publishedById,
          publishedAt: row.publishedAt,
          studentCount: cards.length,
        },
        metadata: { schoolId, className: classRow.name },
      },
      tx
    );
    return { created: row, isFirst: earlier === 0 };
  });

  const studentIds = cards.map((card) => card.studentId);
  const parents = await prisma.parentStudent.findMany({
    where: { studentId: { in: studentIds } },
    select: { parentId: true },
  });
  await createInAppNotifications(prisma, {
    recipientIds: [...studentIds, ...parents.map((link) => link.parentId)],
    type: "GRADE_PUBLISHED",
    title: isFirst ? "Rapor sudah terbit" : "Rapor diperbarui",
    message: `Rapor ${classRow.name}, ${semesterLabel(year)}, bisa dilihat di halaman Rapor.`,
    data: { reportCardId: created.id, classId: classRow.id },
    triggeredById: auth.userId,
  });

  return jsonOk(
    {
      id: created.id,
      classId: created.classId,
      publishedAt: created.publishedAt,
      studentCount: cards.length,
    },
    { status: 201 }
  );
}
