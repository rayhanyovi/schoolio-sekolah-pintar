import { prisma } from "@/lib/prisma";
import {
  jsonOk,
  requireAuth,
  requireRole,
  requireSchoolContext,
} from "@/lib/api";
import { ROLES } from "@/lib/constants";

export async function GET(request: Request) {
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

  // The school as it is now: classes of the active semester, and no students who
  // have graduated or left.
  const activeYear = await prisma.academicYear.findFirst({
    where: { schoolId, isActive: true },
    select: { id: true },
  });

  const [totalStudents, totalTeachers, totalParents, totalClasses] =
    await Promise.all([
      prisma.user.count({
        where: {
          role: "STUDENT",
          schoolId,
          OR: [
            { studentProfile: { is: null } },
            { studentProfile: { is: { status: "ACTIVE" } } },
          ],
        },
      }),
      prisma.user.count({ where: { role: "TEACHER", schoolId } }),
      prisma.user.count({ where: { role: "PARENT", schoolId } }),
      prisma.class.count({
        where: {
          schoolId,
          ...(activeYear ? { academicYearId: activeYear.id } : {}),
        },
      }),
    ]);

  return jsonOk({
    totalStudents,
    totalTeachers,
    totalParents,
    totalClasses,
  });
}
