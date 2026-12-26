import { randomUUID } from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import { buildAttendanceSessionKey } from "@/lib/attendance-session-key";
import { DEMO_PUBLIC_ROLES } from "@/lib/demo-catalog";
import { moveAnswers } from "@/lib/question-answers";
import {
  getDemoSandboxExpiry,
  getDemoTemplateSchoolCode,
} from "@/lib/demo-mode";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;
type IdMap = Map<string, string>;

export type DemoInstanceSummary = {
  id: string;
  schoolId: string;
  templateSchoolId: string;
  adminUserId: string;
  teacherUserId: string;
  studentUserId: string;
  parentUserId: string;
  expiresAt: Date;
  lastAccessedAt: Date;
  createdAt: Date;
};

export type DemoPruneResult = {
  scannedCount: number;
  deletedCount: number;
};

const demoInstanceSelect = {
  id: true,
  schoolId: true,
  templateSchoolId: true,
  adminUserId: true,
  teacherUserId: true,
  studentUserId: true,
  parentUserId: true,
  expiresAt: true,
  lastAccessedAt: true,
  createdAt: true,
} satisfies Prisma.DemoInstanceSelect;

const shortInstanceId = (instanceId: string) =>
  instanceId.replace(/[^a-zA-Z0-9]/g, "").slice(-12).toLowerCase();

export const createDemoInstanceId = () =>
  `demo_${randomUUID().replace(/-/g, "").slice(0, 24)}`;

export const buildSandboxSchoolCode = (
  templateSchoolCode: string,
  instanceId: string,
) => `${templateSchoolCode}-DEMO-${shortInstanceId(instanceId).toUpperCase()}`;

export const buildSandboxIdentifier = (
  identifier: string,
  instanceId: string,
) => {
  const suffix = shortInstanceId(instanceId);
  const [localPart, domain] = identifier.split("@", 2);
  if (localPart && domain) {
    return `${localPart}+demo-${suffix}@${domain}`;
  }
  return `${identifier}.demo.${suffix}`;
};

export const buildSandboxEmail = (email: string | null, instanceId: string) => {
  if (!email) return null;
  return buildSandboxIdentifier(email, instanceId);
};

const mapOptionalId = (map: IdMap, value?: string | null) =>
  value ? map.get(value) ?? null : null;

const requireMappedId = (map: IdMap, value: string, label: string) => {
  const mapped = map.get(value);
  if (!mapped) {
    throw new Error(`DEMO_CLONE_MISSING_${label}`);
  }
  return mapped;
};

const cloneJson = (value: Prisma.JsonValue | null | undefined) =>
  value === null || value === undefined
    ? undefined
    : (value as Prisma.InputJsonValue);

/** Isi rapor menyimpan id siswa dan mata pelajaran, jadi ikut dipetakan. */
const remapReportCards = (
  value: Prisma.JsonValue,
  users: Map<string, string>,
  subjects: Map<string, string>,
) =>
  JSON.parse(JSON.stringify(value), (key, item) => {
    if (key === "studentId") return users.get(item) ?? item;
    if (key === "subjectId") return subjects.get(item) ?? item;
    return item;
  }) as Prisma.InputJsonValue;

const mapEntityId = (
  entityType: string,
  entityId: string | null,
  maps: {
    schoolId: string;
    userMap: IdMap;
    classMap: IdMap;
    subjectMap: IdMap;
    academicYearMap: IdMap;
    assignmentMap: IdMap;
    materialMap: IdMap;
    eventMap: IdMap;
  },
) => {
  if (!entityId) return null;
  if (entityType === "SchoolProfile") return maps.schoolId;
  if (entityType === "User") return maps.userMap.get(entityId) ?? entityId;
  if (entityType === "Class") return maps.classMap.get(entityId) ?? entityId;
  if (entityType === "Subject") return maps.subjectMap.get(entityId) ?? entityId;
  if (entityType === "AcademicYear") {
    return maps.academicYearMap.get(entityId) ?? entityId;
  }
  if (entityType === "Assignment") {
    return maps.assignmentMap.get(entityId) ?? entityId;
  }
  if (entityType === "Material") return maps.materialMap.get(entityId) ?? entityId;
  if (entityType === "CalendarEvent") {
    return maps.eventMap.get(entityId) ?? entityId;
  }
  return entityId;
};

const resolvePublicRoleUserIds = (
  clonedUsers: Array<{ id: string; role: Role; originalIdentifier: string | null }>,
) => {
  const byIdentifier = new Map(
    clonedUsers
      .filter((user) => user.originalIdentifier)
      .map((user) => [user.originalIdentifier as string, user]),
  );

  const findRoleUser = (role: Role, seedIdentifier: string) => {
    const exact = byIdentifier.get(seedIdentifier);
    if (exact?.role === role) return exact.id;

    const fallback = clonedUsers.find((user) => user.role === role);
    if (!fallback) throw new Error(`DEMO_ROLE_USER_NOT_FOUND_${role}`);
    return fallback.id;
  };

  const admin = DEMO_PUBLIC_ROLES.find((item) => item.role === "ADMIN");
  const teacher = DEMO_PUBLIC_ROLES.find((item) => item.role === "TEACHER");
  const student = DEMO_PUBLIC_ROLES.find((item) => item.role === "STUDENT");
  const parent = DEMO_PUBLIC_ROLES.find((item) => item.role === "PARENT");
  if (!admin || !teacher || !student || !parent) {
    throw new Error("DEMO_PUBLIC_ROLE_CATALOG_INCOMPLETE");
  }

  return {
    adminUserId: findRoleUser(Role.ADMIN, admin.seedIdentifier),
    teacherUserId: findRoleUser(Role.TEACHER, teacher.seedIdentifier),
    studentUserId: findRoleUser(Role.STUDENT, student.seedIdentifier),
    parentUserId: findRoleUser(Role.PARENT, parent.seedIdentifier),
  };
};

/* Copies are written table by table, so a school with a year of history is
   ready in seconds. Every column is kept, dates included; only the ids and the
   few values that must be unique change. */

const newId = () => `c${randomUUID().replace(/-/g, "").slice(0, 24)}`;

const BATCH = 1000;
const inBatches = async <T>(
  rows: T[],
  write: (batch: T[]) => Promise<unknown>,
) => {
  for (let start = 0; start < rows.length; start += BATCH) {
    await write(rows.slice(start, start + BATCH));
  }
};

/** Gives every row its new id up front, so other rows can point to it. */
const assignIds = (rows: Array<{ id: string }>): IdMap =>
  new Map(rows.map((row) => [row.id, newId()]));

const cloneTemplateSchoolGraph = async (
  tx: Tx,
  templateSchoolId: string,
  instanceId: string,
  expiresAt: Date,
) => {
  const templateSchool = await tx.schoolProfile.findUnique({
    where: { id: templateSchoolId },
  });
  if (!templateSchool) throw new Error("DEMO_TEMPLATE_SCHOOL_NOT_FOUND");

  const sandboxSchool = await tx.schoolProfile.create({
    data: {
      schoolCode: buildSandboxSchoolCode(templateSchool.schoolCode, instanceId),
      name: templateSchool.name,
      address: templateSchool.address,
      phone: templateSchool.phone,
      email: buildSandboxIdentifier(templateSchool.email, instanceId),
      website: templateSchool.website,
      principalName: templateSchool.principalName,
      logoUrl: templateSchool.logoUrl,
    },
  });
  const schoolId = sandboxSchool.id;
  const suffix = shortInstanceId(instanceId);

  /* ---- people ---- */

  const users = await tx.user.findMany({
    where: { schoolId: templateSchoolId },
    orderBy: { createdAt: "asc" },
  });
  const userMap = assignIds(users);
  const userId = (id: string) => requireMappedId(userMap, id, "USER");
  await inBatches(users, (batch) =>
    tx.user.createMany({
      data: batch.map((row) => ({
        ...row,
        id: userId(row.id),
        schoolId,
        authUserId: row.authUserId
          ? buildSandboxIdentifier(row.authUserId, instanceId)
          : null,
        email: buildSandboxEmail(row.email, instanceId),
        // Tanpa ini demo admin dibuka dengan pengingat "Lengkapi data diri".
        birthDate:
          row.birthDate ??
          (row.role === "ADMIN" ? new Date("1986-04-12") : null),
      })),
    }),
  );

  const ofTemplateUsers = { where: { user: { schoolId: templateSchoolId } } };
  const forNewUser = <T extends { userId: string }>(row: T) => ({
    ...row,
    id: newId(),
    userId: userId(row.userId),
  });

  const credentials = await tx.authCredential.findMany(ofTemplateUsers);
  await tx.authCredential.createMany({
    data: credentials.map((row) => ({
      ...forNewUser(row),
      identifier: buildSandboxIdentifier(row.identifier, instanceId),
      mustChangePassword: false,
      isDefaultPassword: false,
    })),
  });
  const preferences = await tx.notificationPreference.findMany(ofTemplateUsers);
  await tx.notificationPreference.createMany({
    data: preferences.map(forNewUser),
  });
  const teacherProfiles = await tx.teacherProfile.findMany(ofTemplateUsers);
  await tx.teacherProfile.createMany({
    data: teacherProfiles.map(forNewUser),
  });
  const parentProfiles = await tx.parentProfile.findMany(ofTemplateUsers);
  await tx.parentProfile.createMany({ data: parentProfiles.map(forNewUser) });

  /* ---- how the school is set up ---- */

  const academicYears = await tx.academicYear.findMany({
    where: { schoolId: templateSchoolId },
  });
  const academicYearMap = assignIds(academicYears);
  await tx.academicYear.createMany({
    data: academicYears.map((row) => ({
      ...row,
      id: academicYearMap.get(row.id),
      schoolId,
    })),
  });

  const scheduleTemplates = await tx.scheduleTemplate.findMany({
    where: { schoolId: templateSchoolId },
  });
  await tx.scheduleTemplate.createMany({
    data: scheduleTemplates.map((row) => ({ ...row, id: newId(), schoolId })),
  });

  const majors = await tx.major.findMany({
    where: { schoolId: templateSchoolId },
  });
  const majorMap = assignIds(majors);
  await tx.major.createMany({
    data: majors.map((row) => ({ ...row, id: majorMap.get(row.id), schoolId })),
  });

  const subjects = await tx.subject.findMany({
    where: { schoolId: templateSchoolId },
  });
  const subjectMap = assignIds(subjects);
  const subjectId = (id: string) => requireMappedId(subjectMap, id, "SUBJECT");
  await tx.subject.createMany({
    data: subjects.map((row) => ({ ...row, id: subjectId(row.id), schoolId })),
  });

  const classes = await tx.class.findMany({
    where: { schoolId: templateSchoolId },
  });
  const classMap = assignIds(classes);
  const classId = (id: string) => requireMappedId(classMap, id, "CLASS");
  await tx.class.createMany({
    data: classes.map((row) => ({
      ...row,
      id: classId(row.id),
      schoolId,
      academicYearId: mapOptionalId(academicYearMap, row.academicYearId),
      homeroomTeacherId: mapOptionalId(userMap, row.homeroomTeacherId),
    })),
  });

  const studentProfiles = await tx.studentProfile.findMany(ofTemplateUsers);
  await tx.studentProfile.createMany({
    data: studentProfiles.map((row) => ({
      ...forNewUser(row),
      classId: mapOptionalId(classMap, row.classId),
    })),
  });

  const parentLinks = await tx.parentStudent.findMany({
    where: {
      OR: [
        { parent: { schoolId: templateSchoolId } },
        { student: { schoolId: templateSchoolId } },
      ],
    },
  });
  await tx.parentStudent.createMany({
    data: parentLinks.flatMap((link) => {
      const parentId = userMap.get(link.parentId);
      const studentId = userMap.get(link.studentId);
      return parentId && studentId ? [{ parentId, studentId }] : [];
    }),
  });

  const enrollments = await tx.studentClassEnrollment.findMany({
    where: { student: { schoolId: templateSchoolId } },
  });
  await tx.studentClassEnrollment.createMany({
    data: enrollments.map((row) => ({
      ...row,
      id: newId(),
      studentId: userId(row.studentId),
      classId: classId(row.classId),
      academicYearId: mapOptionalId(academicYearMap, row.academicYearId),
    })),
  });

  const subjectTeachers = await tx.subjectTeacher.findMany({
    where: { subject: { schoolId: templateSchoolId } },
  });
  await tx.subjectTeacher.createMany({
    data: subjectTeachers.flatMap((link) => {
      const teacherId = userMap.get(link.teacherId);
      return teacherId
        ? [{ subjectId: subjectId(link.subjectId), teacherId }]
        : [];
    }),
  });

  const subjectClasses = await tx.subjectClass.findMany({
    where: { class: { schoolId: templateSchoolId } },
  });
  await tx.subjectClass.createMany({
    data: subjectClasses.flatMap((link) => {
      const mapped = subjectMap.get(link.subjectId);
      return mapped
        ? [{ subjectId: mapped, classId: classId(link.classId) }]
        : [];
    }),
  });

  const subjectMajors = await tx.subjectMajor.findMany({
    where: { subject: { schoolId: templateSchoolId } },
  });
  await tx.subjectMajor.createMany({
    data: subjectMajors.flatMap((link) => {
      const majorId = majorMap.get(link.majorId);
      return majorId
        ? [{ subjectId: subjectId(link.subjectId), majorId }]
        : [];
    }),
  });

  const majorTeachers = await tx.majorTeacher.findMany({
    where: { major: { schoolId: templateSchoolId } },
  });
  await tx.majorTeacher.createMany({
    data: majorTeachers.flatMap((link) => {
      const majorId = majorMap.get(link.majorId);
      const teacherId = userMap.get(link.teacherId);
      return majorId && teacherId ? [{ majorId, teacherId }] : [];
    }),
  });

  const gradeWeights = await tx.gradeWeight.findMany({
    where: { class: { schoolId: templateSchoolId } },
  });
  await tx.gradeWeight.createMany({
    data: gradeWeights.map((row) => ({
      ...row,
      id: newId(),
      subjectId: subjectId(row.subjectId),
      classId: classId(row.classId),
    })),
  });

  const schedules = await tx.classSchedule.findMany({
    where: { class: { schoolId: templateSchoolId } },
  });
  const scheduleMap = assignIds(schedules);
  await tx.classSchedule.createMany({
    data: schedules.map((row) => ({
      ...row,
      id: scheduleMap.get(row.id),
      classId: classId(row.classId),
      subjectId: subjectId(row.subjectId),
      teacherId: mapOptionalId(userMap, row.teacherId),
    })),
  });

  /* ---- questions, assignments and marks ---- */

  const questions = await tx.question.findMany({
    where: { subject: { is: { schoolId: templateSchoolId } } },
  });
  const questionMap = assignIds(questions);
  await tx.question.createMany({
    data: questions.map((row) => ({
      ...row,
      id: questionMap.get(row.id),
      subjectId: mapOptionalId(subjectMap, row.subjectId),
    })),
  });

  const questionPackages = await tx.questionPackage.findMany({
    where: { subject: { is: { schoolId: templateSchoolId } } },
  });
  const questionPackageMap = assignIds(questionPackages);
  await tx.questionPackage.createMany({
    data: questionPackages.map((row) => ({
      ...row,
      id: questionPackageMap.get(row.id),
      subjectId: mapOptionalId(subjectMap, row.subjectId),
    })),
  });

  const questionPackageItems = await tx.questionPackageItem.findMany({
    where: { package: { subject: { is: { schoolId: templateSchoolId } } } },
  });
  await tx.questionPackageItem.createMany({
    data: questionPackageItems.flatMap((item) => {
      const packageId = questionPackageMap.get(item.packageId);
      const questionId = questionMap.get(item.questionId);
      return packageId && questionId
        ? [{ packageId, questionId, position: item.position }]
        : [];
    }),
  });

  const assignments = await tx.assignment.findMany({
    where: { subject: { schoolId: templateSchoolId } },
  });
  const assignmentMap = assignIds(assignments);
  await inBatches(assignments, (batch) =>
    tx.assignment.createMany({
      data: batch.map((row) => ({
        ...row,
        id: assignmentMap.get(row.id),
        subjectId: subjectId(row.subjectId),
        teacherId: userId(row.teacherId),
        questionPackageId: mapOptionalId(
          questionPackageMap,
          row.questionPackageId,
        ),
      })),
    }),
  );

  const assignmentClasses = await tx.assignmentClass.findMany({
    where: { assignment: { subject: { schoolId: templateSchoolId } } },
  });
  await inBatches(assignmentClasses, (batch) =>
    tx.assignmentClass.createMany({
      data: batch.flatMap((link) => {
        const assignmentId = assignmentMap.get(link.assignmentId);
        const mapped = classMap.get(link.classId);
        return assignmentId && mapped
          ? [{ assignmentId, classId: mapped }]
          : [];
      }),
    }),
  );

  const assignmentQuestions = await tx.assignmentQuestion.findMany({
    where: { assignment: { subject: { schoolId: templateSchoolId } } },
  });
  await inBatches(assignmentQuestions, (batch) =>
    tx.assignmentQuestion.createMany({
      data: batch.flatMap((link) => {
        const assignmentId = assignmentMap.get(link.assignmentId);
        const questionId = questionMap.get(link.questionId);
        return assignmentId && questionId
          ? [{ assignmentId, questionId, position: link.position }]
          : [];
      }),
    }),
  );

  const submissions = await tx.assignmentSubmission.findMany({
    where: { assignment: { subject: { schoolId: templateSchoolId } } },
  });
  await inBatches(submissions, (batch) =>
    tx.assignmentSubmission.createMany({
      data: batch.flatMap((row) => {
        const assignmentId = assignmentMap.get(row.assignmentId);
        const studentId = userMap.get(row.studentId);
        return assignmentId && studentId
          ? [
              {
                ...row,
                id: newId(),
                assignmentId,
                studentId,
                response: cloneJson(
                  moveAnswers(row.response, questionMap) as Prisma.JsonValue,
                ),
              },
            ]
          : [];
      }),
    }),
  );

  /* ---- materials ---- */

  const materials = await tx.material.findMany({
    where: { subject: { schoolId: templateSchoolId } },
  });
  const materialMap = assignIds(materials);
  const materialId = (id: string) =>
    requireMappedId(materialMap, id, "MATERIAL");
  await tx.material.createMany({
    data: materials.map((row) => ({
      ...row,
      id: materialId(row.id),
      subjectId: subjectId(row.subjectId),
      classId: mapOptionalId(classMap, row.classId),
      teacherId: userId(row.teacherId),
    })),
  });

  const uploadIntents = await tx.uploadIntent.findMany({
    where: { material: { subject: { schoolId: templateSchoolId } } },
  });
  const uploadIntentMap = assignIds(uploadIntents);
  await tx.uploadIntent.createMany({
    data: uploadIntents.map((row) => ({
      ...row,
      id: uploadIntentMap.get(row.id),
      materialId: materialId(row.materialId),
      uploadedById: userId(row.uploadedById),
      confirmedById: mapOptionalId(userMap, row.confirmedById),
      uploadTokenHash: `${row.uploadTokenHash}:${suffix}`,
    })),
  });

  const attachments = await tx.materialAttachment.findMany({
    where: { material: { subject: { schoolId: templateSchoolId } } },
  });
  await tx.materialAttachment.createMany({
    data: attachments.map((row) => ({
      ...row,
      id: newId(),
      materialId: materialId(row.materialId),
      uploadIntentId: mapOptionalId(uploadIntentMap, row.uploadIntentId),
    })),
  });

  const uploadScanJobs = await tx.uploadScanJob.findMany({
    where: {
      intent: { material: { subject: { schoolId: templateSchoolId } } },
    },
  });
  await tx.uploadScanJob.createMany({
    data: uploadScanJobs.flatMap((row) => {
      const intentId = uploadIntentMap.get(row.intentId);
      return intentId ? [{ ...row, id: newId(), intentId }] : [];
    }),
  });

  /* ---- forum, notes and calendar ---- */

  const threads = await tx.forumThread.findMany({
    where: { subject: { schoolId: templateSchoolId } },
  });
  const threadMap = assignIds(threads);
  await tx.forumThread.createMany({
    data: threads.map((row) => ({
      ...row,
      id: threadMap.get(row.id),
      subjectId: subjectId(row.subjectId),
      classId: mapOptionalId(classMap, row.classId),
      authorId: userId(row.authorId),
    })),
  });

  const replies = await tx.forumReply.findMany({
    where: { thread: { subject: { schoolId: templateSchoolId } } },
  });
  await tx.forumReply.createMany({
    data: replies.flatMap((row) => {
      const threadId = threadMap.get(row.threadId);
      const authorId = userMap.get(row.authorId);
      return threadId && authorId
        ? [{ ...row, id: newId(), threadId, authorId }]
        : [];
    }),
  });

  const notes = await tx.note.findMany({
    where: { author: { schoolId: templateSchoolId } },
  });
  await tx.note.createMany({
    data: notes.map((row) => ({
      ...row,
      id: newId(),
      subjectId: mapOptionalId(subjectMap, row.subjectId),
      classId: mapOptionalId(classMap, row.classId),
      authorId: userId(row.authorId),
    })),
  });

  const linkedEventIds = await tx.calendarEventClass.findMany({
    where: { class: { schoolId: templateSchoolId } },
    select: { eventId: true },
  });
  const events = await tx.calendarEvent.findMany({
    where: {
      OR: [
        { id: { in: linkedEventIds.map((link) => link.eventId) } },
        { createdBy: { is: { schoolId: templateSchoolId } } },
      ],
    },
  });
  const eventMap = assignIds(events);
  await tx.calendarEvent.createMany({
    data: events.map((row) => ({
      ...row,
      id: eventMap.get(row.id),
      createdById: mapOptionalId(userMap, row.createdById),
    })),
  });

  const eventClasses = await tx.calendarEventClass.findMany({
    where: { eventId: { in: Array.from(eventMap.keys()) } },
  });
  await tx.calendarEventClass.createMany({
    data: eventClasses.flatMap((link) => {
      const eventId = eventMap.get(link.eventId);
      const mapped = classMap.get(link.classId);
      return eventId && mapped ? [{ eventId, classId: mapped }] : [];
    }),
  });

  /* ---- attendance ---- */

  const attendanceSessions = await tx.attendanceSession.findMany({
    where: { class: { schoolId: templateSchoolId } },
  });
  const attendanceSessionMap = assignIds(attendanceSessions);
  await inBatches(attendanceSessions, (batch) =>
    tx.attendanceSession.createMany({
      data: batch.map((row) => {
        const copy = {
          ...row,
          id: attendanceSessionMap.get(row.id),
          classId: classId(row.classId),
          subjectId: subjectId(row.subjectId),
          teacherId: mapOptionalId(userMap, row.teacherId),
          takenByTeacherId: mapOptionalId(userMap, row.takenByTeacherId),
          overriddenById: mapOptionalId(userMap, row.overriddenById),
          scheduleId: mapOptionalId(scheduleMap, row.scheduleId),
        };
        return {
          ...copy,
          // The attendance page finds a lesson's session by this key.
          sessionKey: copy.scheduleId
            ? buildAttendanceSessionKey(copy)
            : `${row.sessionKey}:demo:${suffix}`,
        };
      }),
    }),
  );

  const attendanceRecords = await tx.attendanceRecord.findMany({
    where: { session: { class: { schoolId: templateSchoolId } } },
  });
  await inBatches(attendanceRecords, (batch) =>
    tx.attendanceRecord.createMany({
      data: batch.flatMap((row) => {
        const sessionId = attendanceSessionMap.get(row.sessionId);
        const studentId = userMap.get(row.studentId);
        return sessionId && studentId
          ? [{ ...row, id: newId(), sessionId, studentId }]
          : [];
      }),
    }),
  );

  const teacherAttendanceRows = await tx.teacherAttendance.findMany({
    where: {
      OR: [
        { teacher: { schoolId: templateSchoolId } },
        { session: { class: { schoolId: templateSchoolId } } },
      ],
    },
  });
  await inBatches(teacherAttendanceRows, (batch) =>
    tx.teacherAttendance.createMany({
      data: batch.flatMap((row) => {
        const teacherId = userMap.get(row.teacherId);
        return teacherId
          ? [
              {
                ...row,
                id: newId(),
                teacherId,
                sessionId: mapOptionalId(attendanceSessionMap, row.sessionId),
              },
            ]
          : [];
      }),
    }),
  );

  /* ---- messages and records ---- */

  const notifications = await tx.notification.findMany({
    where: { recipient: { schoolId: templateSchoolId } },
  });
  await inBatches(notifications, (batch) =>
    tx.notification.createMany({
      data: batch.map((row) => ({
        ...row,
        id: newId(),
        recipientId: userId(row.recipientId),
        triggeredById: mapOptionalId(userMap, row.triggeredById),
        data: cloneJson(row.data),
      })),
    }),
  );

  const reportCards = await tx.reportCardSnapshot.findMany({
    where: { class: { schoolId: templateSchoolId } },
  });
  await tx.reportCardSnapshot.createMany({
    data: reportCards.map((row) => ({
      ...row,
      id: newId(),
      classId: classId(row.classId),
      academicYearId: requireMappedId(
        academicYearMap,
        row.academicYearId,
        "REPORT_YEAR",
      ),
      publishedById: userId(row.publishedById),
      snapshot: remapReportCards(row.snapshot, userMap, subjectMap),
    })),
  });

  const parentInvites = await tx.parentInvite.findMany({
    where: { schoolId: templateSchoolId },
  });
  await tx.parentInvite.createMany({
    data: parentInvites.flatMap((row) => {
      const studentId = userMap.get(row.studentId);
      const createdByUserId = userMap.get(row.createdByUserId);
      return studentId && createdByUserId
        ? [
            {
              ...row,
              id: newId(),
              schoolId,
              studentId,
              createdByUserId,
              codeHash: `${row.codeHash}:demo:${suffix}`,
              redeemedByUserId: mapOptionalId(userMap, row.redeemedByUserId),
            },
          ]
        : [];
    }),
  });

  const auditLogs = await tx.auditLog.findMany({
    where: { actor: { is: { schoolId: templateSchoolId } } },
  });
  await inBatches(auditLogs, (batch) =>
    tx.auditLog.createMany({
      data: batch.map((row) => ({
        ...row,
        id: newId(),
        actorId: mapOptionalId(userMap, row.actorId),
        entityId: mapEntityId(row.entityType, row.entityId, {
          schoolId,
          userMap,
          classMap,
          subjectMap,
          academicYearMap,
          assignmentMap,
          materialMap,
          eventMap,
        }),
        beforeData: cloneJson(row.beforeData),
        afterData: cloneJson(row.afterData),
        metadata: cloneJson(row.metadata),
      })),
    }),
  );

  const identifiers = new Map(
    credentials.map((row) => [row.userId, row.identifier]),
  );
  const roleUserIds = resolvePublicRoleUserIds(
    users.map((user) => ({
      id: userId(user.id),
      role: user.role,
      originalIdentifier: identifiers.get(user.id) ?? null,
    })),
  );

  return tx.demoInstance.create({
    data: {
      id: instanceId,
      schoolId,
      templateSchoolId,
      ...roleUserIds,
      expiresAt,
      lastAccessedAt: new Date(),
    },
    select: demoInstanceSelect,
  });
};

export const provisionDemoInstance = async () => {
  const templateSchoolCode = getDemoTemplateSchoolCode();
  const templateSchool = await prisma.schoolProfile.findUnique({
    where: { schoolCode: templateSchoolCode },
    select: { id: true },
  });

  if (!templateSchool) {
    throw new Error(`DEMO_TEMPLATE_SCHOOL_NOT_FOUND:${templateSchoolCode}`);
  }

  const instanceId = createDemoInstanceId();
  const expiresAt = getDemoSandboxExpiry();

  return prisma.$transaction(
    (tx) =>
      cloneTemplateSchoolGraph(tx, templateSchool.id, instanceId, expiresAt),
    { timeout: 60_000 },
  );
};

export const getLiveDemoInstance = async (
  instanceId: string | null | undefined,
  now = new Date(),
) => {
  if (!instanceId) return null;

  const instance = await prisma.demoInstance.findUnique({
    where: { id: instanceId },
    select: demoInstanceSelect,
  });
  if (!instance || instance.expiresAt <= now) return null;

  return prisma.demoInstance.update({
    where: { id: instance.id },
    data: { lastAccessedAt: now },
    select: demoInstanceSelect,
  });
};

export const getOrCreateDemoInstance = async (
  instanceId: string | null | undefined,
) => {
  const existing = await getLiveDemoInstance(instanceId);
  if (existing) return existing;

  await pruneExpiredDemoInstances();
  return provisionDemoInstance();
};

const collectSchoolGraphIds = async (tx: Tx, schoolId: string) => {
  const [users, classes, subjects, academicYears, majors, materials] =
    await Promise.all([
      tx.user.findMany({ where: { schoolId }, select: { id: true } }),
      tx.class.findMany({ where: { schoolId }, select: { id: true } }),
      tx.subject.findMany({ where: { schoolId }, select: { id: true } }),
      tx.academicYear.findMany({ where: { schoolId }, select: { id: true } }),
      tx.major.findMany({ where: { schoolId }, select: { id: true } }),
      tx.material.findMany({
        where: { subject: { schoolId } },
        select: { id: true },
      }),
    ]);

  const userIds = users.map((item) => item.id);
  const classIds = classes.map((item) => item.id);
  const subjectIds = subjects.map((item) => item.id);
  const academicYearIds = academicYears.map((item) => item.id);
  const majorIds = majors.map((item) => item.id);
  const materialIds = materials.map((item) => item.id);

  const [
    assignments,
    questions,
    questionPackages,
    uploadIntents,
    threads,
    attendanceSessions,
    calendarEventLinks,
    calendarEventsByCreator,
  ] = await Promise.all([
    tx.assignment.findMany({
      where: { subjectId: { in: subjectIds } },
      select: { id: true },
    }),
    tx.question.findMany({
      where: { subjectId: { in: subjectIds } },
      select: { id: true },
    }),
    tx.questionPackage.findMany({
      where: { subjectId: { in: subjectIds } },
      select: { id: true },
    }),
    tx.uploadIntent.findMany({
      where: { materialId: { in: materialIds } },
      select: { id: true },
    }),
    tx.forumThread.findMany({
      where: { subjectId: { in: subjectIds } },
      select: { id: true },
    }),
    tx.attendanceSession.findMany({
      where: { classId: { in: classIds } },
      select: { id: true },
    }),
    tx.calendarEventClass.findMany({
      where: { classId: { in: classIds } },
      select: { eventId: true },
    }),
    tx.calendarEvent.findMany({
      where: { createdById: { in: userIds } },
      select: { id: true },
    }),
  ]);

  const assignmentIds = assignments.map((item) => item.id);
  const questionIds = questions.map((item) => item.id);
  const questionPackageIds = questionPackages.map((item) => item.id);
  const uploadIntentIds = uploadIntents.map((item) => item.id);
  const threadIds = threads.map((item) => item.id);
  const attendanceSessionIds = attendanceSessions.map((item) => item.id);
  const eventIds = Array.from(
    new Set([
      ...calendarEventLinks.map((item) => item.eventId),
      ...calendarEventsByCreator.map((item) => item.id),
    ]),
  );

  return {
    userIds,
    classIds,
    subjectIds,
    academicYearIds,
    majorIds,
    materialIds,
    assignmentIds,
    questionIds,
    questionPackageIds,
    uploadIntentIds,
    threadIds,
    attendanceSessionIds,
    eventIds,
  };
};

const deleteDemoInstanceGraph = async (
  tx: Tx,
  instance: Pick<DemoInstanceSummary, "id" | "schoolId">,
) => {
  const ids = await collectSchoolGraphIds(tx, instance.schoolId);

  await tx.demoInstance.delete({ where: { id: instance.id } });

  await tx.uploadScanJob.deleteMany({
    where: { intentId: { in: ids.uploadIntentIds } },
  });
  await tx.materialAttachment.deleteMany({
    where: {
      OR: [
        { materialId: { in: ids.materialIds } },
        { uploadIntentId: { in: ids.uploadIntentIds } },
      ],
    },
  });
  await tx.uploadIntent.deleteMany({
    where: { id: { in: ids.uploadIntentIds } },
  });
  await tx.assignmentSubmission.deleteMany({
    where: { assignmentId: { in: ids.assignmentIds } },
  });
  await tx.assignmentQuestion.deleteMany({
    where: {
      OR: [
        { assignmentId: { in: ids.assignmentIds } },
        { questionId: { in: ids.questionIds } },
      ],
    },
  });
  await tx.assignmentClass.deleteMany({
    where: { assignmentId: { in: ids.assignmentIds } },
  });
  await tx.assignment.deleteMany({ where: { id: { in: ids.assignmentIds } } });
  await tx.questionPackageItem.deleteMany({
    where: {
      OR: [
        { packageId: { in: ids.questionPackageIds } },
        { questionId: { in: ids.questionIds } },
      ],
    },
  });
  await tx.questionPackage.deleteMany({
    where: { id: { in: ids.questionPackageIds } },
  });
  await tx.question.deleteMany({ where: { id: { in: ids.questionIds } } });
  await tx.attendanceRecord.deleteMany({
    where: { sessionId: { in: ids.attendanceSessionIds } },
  });
  await tx.teacherAttendance.deleteMany({
    where: {
      OR: [
        { teacherId: { in: ids.userIds } },
        { sessionId: { in: ids.attendanceSessionIds } },
      ],
    },
  });
  await tx.attendanceSession.deleteMany({
    where: { id: { in: ids.attendanceSessionIds } },
  });
  await tx.classSchedule.deleteMany({
    where: {
      OR: [
        { classId: { in: ids.classIds } },
        { subjectId: { in: ids.subjectIds } },
        { teacherId: { in: ids.userIds } },
      ],
    },
  });
  await tx.material.deleteMany({ where: { id: { in: ids.materialIds } } });
  await tx.forumReply.deleteMany({ where: { threadId: { in: ids.threadIds } } });
  await tx.forumThread.deleteMany({ where: { id: { in: ids.threadIds } } });
  await tx.note.deleteMany({
    where: {
      OR: [
        { authorId: { in: ids.userIds } },
        { subjectId: { in: ids.subjectIds } },
        { classId: { in: ids.classIds } },
      ],
    },
  });
  await tx.calendarEventClass.deleteMany({
    where: {
      OR: [
        { eventId: { in: ids.eventIds } },
        { classId: { in: ids.classIds } },
      ],
    },
  });
  await tx.calendarEvent.deleteMany({ where: { id: { in: ids.eventIds } } });
  await tx.notification.deleteMany({
    where: {
      OR: [
        { recipientId: { in: ids.userIds } },
        { triggeredById: { in: ids.userIds } },
      ],
    },
  });
  await tx.notificationPreference.deleteMany({
    where: { userId: { in: ids.userIds } },
  });
  await tx.parentInvite.deleteMany({
    where: {
      OR: [
        { schoolId: instance.schoolId },
        { studentId: { in: ids.userIds } },
        { createdByUserId: { in: ids.userIds } },
        { redeemedByUserId: { in: ids.userIds } },
      ],
    },
  });
  await tx.parentStudent.deleteMany({
    where: {
      OR: [
        { parentId: { in: ids.userIds } },
        { studentId: { in: ids.userIds } },
      ],
    },
  });
  await tx.studentClassEnrollment.deleteMany({
    where: {
      OR: [
        { studentId: { in: ids.userIds } },
        { classId: { in: ids.classIds } },
        { academicYearId: { in: ids.academicYearIds } },
      ],
    },
  });
  await tx.reportCardSnapshot.deleteMany({
    where: {
      OR: [
        { classId: { in: ids.classIds } },
        { academicYearId: { in: ids.academicYearIds } },
        { publishedById: { in: ids.userIds } },
      ],
    },
  });
  await tx.gradeWeight.deleteMany({
    where: {
      OR: [
        { classId: { in: ids.classIds } },
        { subjectId: { in: ids.subjectIds } },
      ],
    },
  });
  await tx.subjectTeacher.deleteMany({
    where: {
      OR: [
        { subjectId: { in: ids.subjectIds } },
        { teacherId: { in: ids.userIds } },
      ],
    },
  });
  await tx.subjectClass.deleteMany({
    where: {
      OR: [
        { subjectId: { in: ids.subjectIds } },
        { classId: { in: ids.classIds } },
      ],
    },
  });
  await tx.subjectMajor.deleteMany({
    where: {
      OR: [
        { subjectId: { in: ids.subjectIds } },
        { majorId: { in: ids.majorIds } },
      ],
    },
  });
  await tx.majorTeacher.deleteMany({
    where: {
      OR: [
        { majorId: { in: ids.majorIds } },
        { teacherId: { in: ids.userIds } },
      ],
    },
  });
  await tx.studentProfile.deleteMany({ where: { userId: { in: ids.userIds } } });
  await tx.teacherProfile.deleteMany({ where: { userId: { in: ids.userIds } } });
  await tx.parentProfile.deleteMany({ where: { userId: { in: ids.userIds } } });
  await tx.passwordResetToken.deleteMany({
    where: { credential: { userId: { in: ids.userIds } } },
  });
  await tx.authCredential.deleteMany({ where: { userId: { in: ids.userIds } } });
  await tx.auditLog.deleteMany({
    where: {
      OR: [
        { actorId: { in: ids.userIds } },
        { entityId: instance.schoolId },
        { entityId: { in: ids.userIds } },
      ],
    },
  });
  await tx.user.deleteMany({ where: { id: { in: ids.userIds } } });
  await tx.class.deleteMany({ where: { id: { in: ids.classIds } } });
  await tx.subject.deleteMany({ where: { id: { in: ids.subjectIds } } });
  await tx.major.deleteMany({ where: { id: { in: ids.majorIds } } });
  await tx.scheduleTemplate.deleteMany({ where: { schoolId: instance.schoolId } });
  await tx.academicYear.deleteMany({
    where: { id: { in: ids.academicYearIds } },
  });
  await tx.schoolProfile.delete({ where: { id: instance.schoolId } });
};

export const pruneExpiredDemoInstances = async (
  now = new Date(),
): Promise<DemoPruneResult> => {
  const expiredInstances = await prisma.demoInstance.findMany({
    where: { expiresAt: { lte: now } },
    select: { id: true, schoolId: true },
    orderBy: { expiresAt: "asc" },
  });

  let deletedCount = 0;
  for (const instance of expiredInstances) {
    await prisma.$transaction(
      (tx) => deleteDemoInstanceGraph(tx, instance),
      { timeout: 60_000 },
    );
    deletedCount += 1;
  }

  return {
    scannedCount: expiredInstances.length,
    deletedCount,
  };
};

