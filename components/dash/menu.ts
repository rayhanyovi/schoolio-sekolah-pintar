import type { ComponentType } from "react";
import {
  BookIcon,
  CalendarIcon,
  CapIcon,
  ClassIcon,
  ClockIcon,
  HomeIcon,
  NoteIcon,
  PeopleIcon,
  PresentIcon,
  QuestionsIcon,
  RaporIcon,
  ReportIcon,
  SettingsIcon,
  SignpostIcon,
  StarIcon,
  TalkIcon,
  TaskIcon,
} from "./icons";
import type { Person } from "@/components/landing/art";
import type { Role } from "@/lib/constants";

export type MenuItem = { icon: ComponentType; label: string; href: string };

const at = (icon: ComponentType, label: string, page = ""): MenuItem => ({
  icon,
  label,
  href: page ? `/dashboard/${page}` : "/dashboard",
});

export const MENU: Record<Role, MenuItem[]> = {
  ADMIN: [
    at(HomeIcon, "Beranda"),
    at(PeopleIcon, "Pengguna", "users"),
    at(ClassIcon, "Kelas", "classes"),
    at(SignpostIcon, "Jurusan", "majors"),
    at(CapIcon, "Mata Pelajaran", "subjects"),
    at(ClockIcon, "Jadwal", "schedules"),
    at(PresentIcon, "Absensi", "attendance"),
    at(CalendarIcon, "Kalender", "calendar"),
    at(RaporIcon, "Rapor", "report-cards"),
    at(ReportIcon, "Laporan", "analytics"),
    at(SettingsIcon, "Pengaturan", "settings"),
  ],
  TEACHER: [
    at(HomeIcon, "Beranda"),
    at(ClockIcon, "Jadwal", "schedules"),
    at(PresentIcon, "Absensi", "attendance"),
    at(TaskIcon, "Tugas", "assignments"),
    at(BookIcon, "Materi", "materials"),
    at(QuestionsIcon, "Bank Soal", "question-bank"),
    at(StarIcon, "Penilaian", "grades"),
    at(CalendarIcon, "Kalender", "calendar"),
    at(TalkIcon, "Forum", "forum"),
    at(NoteIcon, "Catatan", "notes"),
  ],
  STUDENT: [
    at(HomeIcon, "Beranda"),
    at(ClockIcon, "Jadwal", "schedules"),
    at(TaskIcon, "Tugas", "assignments"),
    at(StarIcon, "Nilai", "grades"),
    at(RaporIcon, "Rapor", "report-cards"),
    at(BookIcon, "Materi", "materials"),
    at(PresentIcon, "Kehadiran", "attendance"),
    at(CalendarIcon, "Kalender", "calendar"),
    at(TalkIcon, "Forum", "forum"),
    at(NoteIcon, "Catatan", "notes"),
  ],
  PARENT: [
    at(HomeIcon, "Beranda"),
    at(ClockIcon, "Jadwal", "schedules"),
    at(PresentIcon, "Kehadiran", "attendance"),
    at(TaskIcon, "Tugas", "assignments"),
    at(StarIcon, "Nilai", "grades"),
    at(RaporIcon, "Rapor", "report-cards"),
    at(BookIcon, "Materi", "materials"),
    at(CalendarIcon, "Kalender", "calendar"),
  ],
};

/** The four pages in the bar at the bottom of a phone; the rest is in "Menu". */
const BAR: Record<Role, string[]> = {
  ADMIN: ["", "/users", "/schedules", "/attendance"],
  TEACHER: ["", "/schedules", "/attendance", "/assignments"],
  STUDENT: ["", "/schedules", "/assignments", "/grades"],
  PARENT: ["", "/attendance", "/assignments", "/grades"],
};

export const barItems = (role: Role) =>
  BAR[role].map((page) =>
    MENU[role].find((item) => item.href === `/dashboard${page}`)!,
  );

/** Whether `pathname` is this menu item's page or one below it. */
export const isOn = (pathname: string, href: string) =>
  pathname === href ||
  (href !== "/dashboard" && pathname.startsWith(`${href}/`));

export const PERSON: Record<Role, Person> = {
  ADMIN: "admin",
  TEACHER: "teacher",
  STUDENT: "student",
  PARENT: "parent",
};
