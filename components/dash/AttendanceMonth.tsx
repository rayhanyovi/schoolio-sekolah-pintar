"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { id } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import type { AttendanceStatus } from "@/lib/constants";

const WORDS: Record<AttendanceStatus, string> = {
  PRESENT: "hadir",
  ABSENT: "alpa",
  SICK: "sakit",
  PERMIT: "izin",
};
const ORDER: AttendanceStatus[] = ["ABSENT", "SICK", "PERMIT", "PRESENT"];

/** One person's month: how many lessons per day, by answer. */
export function AttendanceMonth({
  month,
  onMonthChange,
  records,
}: {
  month: Date;
  onMonthChange: (month: Date) => void;
  records: { date: Date; status: string }[];
}) {
  const perDay = new Map<string, Partial<Record<AttendanceStatus, number>>>();
  for (const record of records) {
    const key = format(record.date, "yyyy-MM-dd");
    const day = perDay.get(key) ?? {};
    const status = record.status as AttendanceStatus;
    day[status] = (day[status] ?? 0) + 1;
    perDay.set(key, day);
  }
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });

  return (
    <section className="month">
      <header>
        <h2>{format(month, "MMMM yyyy", { locale: id })}</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onMonthChange(addMonths(month, -1))}
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onMonthChange(addMonths(month, 1))}
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </header>
      <div className="days">
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((name) => (
          <b key={name}>{name}</b>
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const counts = perDay.get(key) ?? {};
          return (
            <div
              key={key}
              data-outside={!isSameMonth(day, month) || undefined}
              data-today={isToday(day) || undefined}
            >
              <time dateTime={key}>{format(day, "d")}</time>
              {ORDER.filter((status) => counts[status]).map((status) => (
                <span key={status} data-status={status}>
                  {counts[status]} {WORDS[status]}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
