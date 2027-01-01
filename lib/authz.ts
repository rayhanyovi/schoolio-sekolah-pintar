import { prisma } from "@/lib/prisma";
import { Role, ROLES } from "@/lib/constants";
import { AuthSession } from "@/lib/server-auth";

export type ActorContext = AuthSession & {
  schoolId: string | null;
};

export const toActorContext = (session: AuthSession): ActorContext => ({
  ...session,
  schoolId: session.schoolId ?? null,
});

export const hasAnyRole = (actor: ActorContext, roles: Role[]) =>
  roles.includes(actor.role);

export const canAccessOwnUser = (actor: ActorContext, userId: string) =>
  actor.role === ROLES.ADMIN || actor.userId === userId;

export const listLinkedStudentIds = async (parentId: string) => {
  const rows = await prisma.parentStudent.findMany({
    where: { parentId },
    select: { studentId: true },
  });
  return rows.map((row) => row.studentId);
};

export const getStudentClassId = async (studentId: string) => {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: studentId },
    select: { classId: true },
  });
  return profile?.classId ?? null;
};

export const listLinkedClassIdsForParent = async (parentId: string) => {
  const linkedStudentIds = await listLinkedStudentIds(parentId);
  if (!linkedStudentIds.length) {
    return [];
  }

  const profiles = await prisma.studentProfile.findMany({
    where: { userId: { in: linkedStudentIds } },
    select: { classId: true },
  });

  return Array.from(
    new Set(
      profiles
        .map((profile) => profile.classId)
        .filter((value): value is string => Boolean(value))
    )
  );
};

export const isTeacherAssignedToSubject = async (
  teacherId: string,
  subjectId: string
) => {
  const relation = await prisma.subjectTeacher.findUnique({
    where: {
      subjectId_teacherId: {
        subjectId,
        teacherId,
      },
    },
    select: { teacherId: true },
  });
  return Boolean(relation);
};

export const isSubjectInSchool = async (subjectId: string, schoolId: string) => {
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, schoolId },
    select: { id: true },
  });
  return Boolean(subject);
};

export const isClassInSchool = async (classId: string, schoolId: string) => {
  const classRow = await prisma.class.findFirst({
    where: { id: classId, schoolId },
    select: { id: true },
  });
  return Boolean(classRow);
};

export const isSubjectLinkedToClass = async (
  subjectId: string,
  classId: string
) => {
  const relation = await prisma.subjectClass.findUnique({
    where: {
      subjectId_classId: {
        subjectId,
        classId,
      },
    },
    select: { classId: true },
  });
  return Boolean(relation);
};

export const isSubjectLinkedToAllClasses = async (
  subjectId: string,
  classIds: string[]
) => {
  if (!classIds.length) return true;
  const rows = await prisma.subjectClass.findMany({
    where: {
      subjectId,
      classId: { in: classIds },
    },
    select: { classId: true },
  });
  return rows.length === classIds.length;
};

export const canTeacherManageSubjectClass = async (
  teacherId: string,
  subjectId: string,
  schoolId: string,
  classId?: string | null
) => {
  const subjectInSchool = await isSubjectInSchool(subjectId, schoolId);
  if (!subjectInSchool) return false;

  if (classId) {
    const classInSchool = await isClassInSchool(classId, schoolId);
    if (!classInSchool) return false;
  }

  const hasSubjectAccess = await isTeacherAssignedToSubject(teacherId, subjectId);
  if (!hasSubjectAccess) return false;
  if (!classId) return true;
  return isSubjectLinkedToClass(subjectId, classId);
};

export const canViewStudent = async (
  actor: ActorContext,
  studentId: string
) => {
  if (!actor.schoolId) return false;
  if (actor.role === ROLES.ADMIN || actor.role === ROLES.TEACHER) {
    const student = await prisma.user.findFirst({
      where: {
        id: studentId,
        role: ROLES.STUDENT,
        schoolId: actor.schoolId,
      },
      select: { id: true },
    });
    return Boolean(student);
  }
  if (actor.role === ROLES.STUDENT) {
    return actor.userId === studentId;
  }
  if (actor.role === ROLES.PARENT) {
    const linked = await prisma.parentStudent.findUnique({
      where: {
        parentId_studentId: {
          parentId: actor.userId,
          studentId,
        },
      },
      select: {
        student: {
          select: { schoolId: true },
        },
      },
    });
    return linked?.student.schoolId === actor.schoolId;
  }
  return false;
};

export const canViewParent = async (
  actor: ActorContext,
  parentId: string
) => {
  if (!actor.schoolId) return false;
  if (actor.role === ROLES.ADMIN || actor.role === ROLES.TEACHER) {
    const parent = await prisma.user.findFirst({
      where: {
        id: parentId,
        role: ROLES.PARENT,
        schoolId: actor.schoolId,
      },
      select: { id: true },
    });
    return Boolean(parent);
  }
  if (actor.role === ROLES.PARENT) {
    return actor.userId === parentId;
  }
  return false;
};

/** Aturan baca materi, dipakai halaman materi dan unduhan lampirannya. */
export const canReadMaterial = async (
  actor: { userId: string; role: Role },
  material: { teacherId: string; classId: string | null }
) => {
  if (actor.role === ROLES.ADMIN) return true;
  if (actor.role === ROLES.TEACHER) return material.teacherId === actor.userId;
  if (actor.role === ROLES.STUDENT) {
    const ownClassId = await getStudentClassId(actor.userId);
    return Boolean(
      ownClassId && (material.classId === null || material.classId === ownClassId)
    );
  }
  if (actor.role === ROLES.PARENT) {
    if (material.classId === null) return true;
    return (await listLinkedClassIdsForParent(actor.userId)).includes(material.classId);
  }
  return false;
};
