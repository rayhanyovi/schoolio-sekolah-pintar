/* What has to be true in the sample school before a guide is recorded, as SQL. */
const user = (name: string) => `(select id from "User" where name = '${name}' limit 1)`;
const TODAY = "'2026-11-17'";

/** Someone who just signed up and has not picked a role yet. */
const NEWCOMER = `
  insert into "User" (id, name, role, email, "createdAt", "updatedAt")
    values ('help-newcomer', '', 'STUDENT', 'baru@contoh.sch.id', now(), now());
  insert into "AuthCredential" (id, "userId", identifier, "passwordHash", "passwordSalt", "updatedAt")
    select 'help-newcomer', 'help-newcomer', 'baru@contoh.sch.id', "passwordHash", "passwordSalt", now()
    from "AuthCredential" where identifier = 'siswa.xmipa1.01';`;

const DENI_TODAY = `(select id from "AttendanceSession" where date = ${TODAY} and "teacherId" = ${user("Deni Kurniawan")})`;

/** Deni has not started today's lesson yet. */
const NOT_STARTED = `
  delete from "TeacherAttendance" where date = ${TODAY} and "teacherId" = ${user("Deni Kurniawan")};`;

/** The question and its thank-you are Alya's own. */
const ALYA_ASKS = `
  update "ForumReply" set "authorId" = ${user("Alya Safitri")} where "authorId" = ${user("Fikri Maulana")}
    and "threadId" in (select id from "ForumThread" where title like 'Kenapa simpangan bandul%');
  update "ForumThread" set "authorId" = ${user("Alya Safitri")}
    where title like 'Kenapa simpangan bandul%' and "authorId" = ${user("Fikri Maulana")};`;

export const SETUPS: Record<string, string> = {
  "home-children": `
    insert into "ParentStudent" ("parentId", "studentId") values (${user("Budi Safitri")}, ${user("Farrel Akbar")});
    update "User" set name = 'Farrel Safitri' where name = 'Farrel Akbar';`,

  "calendar-edit-teacher": `
    insert into "CalendarEvent" (id, title, description, date, type, "createdById", "createdAt", "updatedAt")
      values ('help-event', 'Pengambilan Alat Praktikum', 'Di lab Fisika, jam istirahat kedua.', '2026-11-19', 'ACTIVITY',
        ${user("Deni Kurniawan")}, now(), now());`,

  "forum-own-edit": ALYA_ASKS,
  "forum-own-best": `${ALYA_ASKS}
    update "ForumReply" set "isAcceptedAnswer" = false
      where "threadId" in (select id from "ForumThread" where title like 'Kenapa simpangan bandul%');`,

  "schedules-substitute": `
    update "TeacherAttendance" set status = 'SICK', "isAllDay" = true, "sessionId" = null, note = 'Demam'
      where date = ${TODAY} and "teacherId" = ${user("Hana Rosyidah")};`,

  "attendance-take": NOT_STARTED,
  "attendance-absent": NOT_STARTED,

  "attendance-fix": `
    update "AttendanceSession" set "takenByTeacherId" = "teacherId" where id = ${DENI_TODAY};
    insert into "AttendanceRecord" (id, "sessionId", "studentId", status)
      select 'help-' || p."userId", ${DENI_TODAY}, p."userId", 'PRESENT'
      from "StudentProfile" p where p."classId" = (select "classId" from "AttendanceSession" where id = ${DENI_TODAY});`,

  "work-choice": `
    delete from "AssignmentSubmission" where "studentId" = ${user("Alya Safitri")}
      and "assignmentId" in (select id from "Assignment" where title = 'Kuis Unsur dan Ikatan');`,

  "forum-best": `
    update "ForumReply" set "isAcceptedAnswer" = false
      where "threadId" = (select id from "ForumThread" where title like 'Kenapa simpangan bandul%' limit 1);`,

  "settings-year-switch": `
    insert into "AcademicYear" (id, year, semester, "startDate", "endDate", "schoolId", "createdAt", "updatedAt")
      select 'help-next-semester', '2026/2027', 'EVEN', '2027-01-04', '2027-06-30', "schoolId", now(), now()
      from "AcademicYear" where "isActive";`,

  "change-password": `
    update "AuthCredential" set "mustChangePassword" = true where identifier = 'siswa.xmipa1.02';`,

  "onboarding-join": NEWCOMER,
  "onboarding-parent": NEWCOMER,
  "onboarding-admin": NEWCOMER,
};

type Call = { as: "admin"; url: string; body: object };

/** The same, for what is easier to do through the app itself. */
export const CALLS: Record<string, (ask: (sql: string) => string) => Call> = {
  "report-student": publish,
  "report-parent": publish,
};

function publish(ask: (sql: string) => string): Call {
  const classId = ask(
    `select c.id from "Class" c join "AcademicYear" y on y.id = c."academicYearId" where c.name = 'X MIPA 1' and y."isActive"`,
  );
  return { as: "admin", url: "/api/grades/report-cards", body: { classId } };
}
