import { format } from "date-fns";
import { id } from "date-fns/locale";
import type { AcademicYearSummary, CalendarEventSummary } from "@/lib/schemas";

const key = (date: Date) => format(date, "yyyy-MM-dd");

/** Libur sekolah di hari itu. Libur untuk kelas tertentu saja tidak dihitung. */
export const holidayOn = (date: Date, events: CalendarEventSummary[]) =>
  events.find(
    (event) =>
      event.type === "HOLIDAY" &&
      event.classIds.length === 0 &&
      key(event.date) <= key(date) &&
      key(event.endDate ?? event.date) >= key(date),
  );

/** Semester yang dipakai belum mulai atau sudah lewat di hari itu. */
export const outsideSemester = (date: Date, years: AcademicYearSummary[]) => {
  const year = years.find((item) => item.isActive);
  if (!year) return "";
  if (key(date) < key(year.startDate)) {
    return `Semester ini baru mulai ${format(year.startDate, "d MMMM yyyy", { locale: id })}.`;
  }
  return key(date) > key(year.endDate) ? "Semester ini sudah selesai." : "";
};

/** Kenapa hari itu tidak ada pelajaran walau ada di jadwal, atau kosong. */
export const dayOffReason = (
  date: Date,
  events: CalendarEventSummary[],
  years: AcademicYearSummary[],
) => {
  const outside = outsideSemester(date, years);
  if (outside) return outside;
  const holiday = holidayOn(date, events);
  return holiday ? `Libur, ${holiday.title}.` : "";
};
