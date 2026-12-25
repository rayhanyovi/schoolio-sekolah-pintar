import type { StaticImageData } from "next/image";
import admin from "./images/admin.webp";
import adminCalendar from "./images/admin-calendar.webp";
import adminClash from "./images/admin-clash.webp";
import adminReport from "./images/admin-report.webp";
import adminSaved from "./images/admin-saved.webp";
import parent from "./images/parent.webp";
import parentAbsent from "./images/parent-absent.webp";
import parentCall from "./images/parent-call.webp";
import parentDoubt from "./images/parent-doubt.webp";
import parentSick from "./images/parent-sick.webp";
import student from "./images/student.webp";
import studentCool from "./images/student-cool.webp";
import studentHandin from "./images/student-handin.webp";
import studentMarked from "./images/student-marked.webp";
import studentSigh from "./images/student-sigh.webp";
import teacher from "./images/teacher.webp";
import teacherAbsent from "./images/teacher-absent.webp";
import teacherMoved from "./images/teacher-moved.webp";
import teacherProud from "./images/teacher-proud.webp";
import teacherSick from "./images/teacher-sick.webp";

export { default as heroArt } from "./images/hero.webp";
export { default as schoolArt } from "./images/school.webp";
export { default as raisedPaperArt } from "./images/student-marked.webp";

/**
 * A pose sits over the usual portrait. `left` and `width` are percentages of
 * that portrait, measured so the head keeps its size and place.
 */
export type Pose = { src: StaticImageData; left: number; width: number };

const pose = (src: StaticImageData, left: number, width: number): Pose => ({
  src,
  left,
  width,
});

export const PORTRAITS = { admin, parent, student, teacher };
export type Person = keyof typeof PORTRAITS;

export const POSES = {
  adminClash: pose(adminClash, 10.96, 81.79),
  adminSaved: pose(adminSaved, 11.21, 80.26),
  adminCalendar: pose(adminCalendar, 14.11, 78.14),
  adminReport: pose(adminReport, 9.35, 79.04),
  parentSick: pose(parentSick, 6.64, 85.51),
  parentAbsent: pose(parentAbsent, 6.57, 80.39),
  parentDoubt: pose(parentDoubt, -0.37, 93.01),
  parentCall: pose(parentCall, 6.61, 82.38),
  studentHandin: pose(studentHandin, 9.91, 92.67),
  studentMarked: pose(studentMarked, 4.7, 93.48),
  studentSigh: pose(studentSigh, -1.83, 75.88),
  studentCool: pose(studentCool, 9.66, 76.7),
  teacherSick: pose(teacherSick, 3.95, 88.86),
  teacherAbsent: pose(teacherAbsent, -5.91, 101.73),
  teacherProud: pose(teacherProud, 4.88, 90.71),
  teacherMoved: pose(teacherMoved, 2.05, 85.9),
};
