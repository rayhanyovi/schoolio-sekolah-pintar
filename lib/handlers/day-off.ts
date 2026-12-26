import { addDays, format } from "date-fns";
import { dayOffReason } from "@/lib/day-off";
import { listAcademicYears } from "@/lib/handlers/academic-years";
import { listEvents } from "@/lib/handlers/calendar";

const key = (date: Date) => format(date, "yyyy-MM-dd");

/** Kenapa tidak ada pelajaran di tanggal itu, atau kosong kalau hari biasa. */
export const getDayOff = async (date: Date) => {
  const [events, years] = await Promise.all([
    listEvents({
      dateFrom: key(addDays(date, -1)),
      dateTo: key(addDays(date, 1)),
    }),
    listAcademicYears(),
  ]);
  return dayOffReason(date, events, years);
};
