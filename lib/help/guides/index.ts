import type { HelpPage } from "../types";
import { profile, settings } from "./account";
import { assignmentPages } from "./assignments";
import { attendance } from "./attendance";
import { auth, changePassword, demo, onboarding } from "./entry";
import { home } from "./home";
import { materials, questionBank } from "./learning";
import { analytics, grades, reportCardClass, reportCards } from "./results";
import { schedules } from "./schedules";
import { classes, majors, subjects } from "./school";
import { calendar, forum, notes } from "./together";
import { users } from "./users";

/** Urutannya dipakai di daftar semua bantuan. */
export const PAGES: HelpPage[] = [
  home,
  users,
  classes,
  majors,
  subjects,
  schedules,
  attendance,
  ...assignmentPages,
  materials,
  questionBank,
  grades,
  reportCards,
  reportCardClass,
  calendar,
  forum,
  notes,
  analytics,
  settings,
  profile,
  auth,
  changePassword,
  onboarding,
  demo,
];
