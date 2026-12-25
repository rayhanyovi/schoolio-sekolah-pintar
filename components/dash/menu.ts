import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  Layers,
  Library,
  MessageSquare,
  School,
  Settings,
  StickyNote,
  Users,
} from "lucide-react";
import type { Person } from "@/components/landing/art";
import type { Role } from "@/lib/constants";

export type MenuItem = { icon: LucideIcon; label: string; href: string };

const at = (icon: LucideIcon, label: string, page = ""): MenuItem => ({
  icon,
  label,
  href: page ? `/dashboard/${page}` : "/dashboard",
});

export const MENU: Record<Role, MenuItem[]> = {
  ADMIN: [
    at(Home, "Beranda"),
    at(Users, "Pengguna", "users"),
    at(School, "Kelas", "classes"),
    at(Layers, "Jurusan", "majors"),
    at(GraduationCap, "Mata Pelajaran", "subjects"),
    at(Calendar, "Jadwal", "schedules"),
    at(ClipboardCheck, "Absensi", "attendance"),
    at(CalendarDays, "Kalender", "calendar"),
    at(BarChart3, "Laporan", "analytics"),
    at(Settings, "Pengaturan", "settings"),
  ],
  TEACHER: [
    at(Home, "Beranda"),
    at(Calendar, "Jadwal", "schedules"),
    at(ClipboardCheck, "Absensi", "attendance"),
    at(FileText, "Tugas", "assignments"),
    at(BookOpen, "Materi", "materials"),
    at(Library, "Bank Soal", "question-bank"),
    at(BarChart3, "Penilaian", "grades"),
    at(CalendarDays, "Kalender", "calendar"),
    at(MessageSquare, "Forum", "forum"),
    at(StickyNote, "Catatan", "notes"),
  ],
  STUDENT: [
    at(Home, "Beranda"),
    at(Calendar, "Jadwal", "schedules"),
    at(FileText, "Tugas", "assignments"),
    at(BarChart3, "Nilai", "grades"),
    at(BookOpen, "Materi", "materials"),
    at(ClipboardCheck, "Kehadiran", "attendance"),
    at(CalendarDays, "Kalender", "calendar"),
    at(MessageSquare, "Forum", "forum"),
    at(StickyNote, "Catatan", "notes"),
  ],
  PARENT: [
    at(Home, "Beranda"),
    at(ClipboardCheck, "Kehadiran", "attendance"),
    at(FileText, "Tugas", "assignments"),
    at(BarChart3, "Nilai", "grades"),
    at(CalendarDays, "Kalender", "calendar"),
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
