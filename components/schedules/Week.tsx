"use client";

import type { ReactNode } from "react";
import { format, isToday } from "date-fns";
import { id } from "date-fns/locale";
import { clock, toLessons, useNow } from "@/components/dash/day";
import { ClassMark, SubjectMark, classHue } from "@/components/dash/marks";
import { lookOf } from "@/components/dash/subject-icons";
import type { ScheduleSummary } from "@/lib/schemas";

type WeekProps = {
  days: Date[];
  lessonsOn: (day: Date) => ScheduleSummary[];
  /** The name of the holiday on that day, if it is one. */
  holidayOn: (day: Date) => string | undefined;
  /** Teachers look for the class they teach, everyone else for the subject. */
  byClass: boolean;
  isLoading: boolean;
};

const named = (lesson: ScheduleSummary, byClass: boolean) =>
  byClass
    ? { title: lesson.className, under: lesson.subjectName }
    : { title: lesson.subjectName, under: lesson.teacherName };

/** Wide screens: the hours on the left, six days next to each other. */
export function WeekTable({
  days,
  lessonsOn,
  holidayOn,
  byClass,
  isLoading,
  withClass,
  onOpen,
}: WeekProps & {
  /** More than one class at once, so each lesson says which. */
  withClass: boolean;
  onOpen: (day: Date) => void;
}) {
  const now = useNow();
  const all = days.flatMap(lessonsOn);
  const starts = [...new Set(all.map((lesson) => lesson.startTime))].sort();
  const endOf = (start: string) => {
    const ends = new Set(
      all
        .filter((item) => item.startTime === start)
        .map((item) => item.endTime),
    );
    return ends.size === 1 ? [...ends][0] : "";
  };
  const lastRow = Math.max(starts.length, 1) + 2;

  return (
    <div className="week-table">
      {starts.map((start, index) => (
        <p
          key={start}
          className="hour"
          style={{ gridRow: index + 2 }}
          aria-hidden="true"
        >
          <b>{clock(start)}</b>
          {endOf(start) && clock(endOf(start))}
        </p>
      ))}
      {days.map((day, index) => {
        const gridColumn = index + 2;
        const holiday = holidayOn(day);
        const lessons = lessonsOn(day);
        const states = new Map(
          toLessons(lessons, now).map((item) => [item.id, item.state]),
        );
        return (
          <section key={day.toISOString()}>
            {isToday(day) && (
              <i
                className="today"
                style={{ gridColumn, gridRow: `1 / ${lastRow}` }}
              />
            )}
            <h2
              style={{ gridColumn }}
              data-today={isToday(day) || undefined}
              data-holiday={Boolean(holiday) || undefined}
            >
              <button type="button" onClick={() => onOpen(day)}>
                {format(day, "EEEE", { locale: id })}
                {holiday && lessons.length > 0 && ", libur"}
                <b>{format(day, "d")}</b>
              </button>
            </h2>
            {lessons.length === 0 && (holiday || !isLoading) && (
              <p
                className="free"
                data-holiday={Boolean(holiday) || undefined}
                style={{ gridColumn, gridRow: `2 / ${lastRow}` }}
              >
                {holiday ? (
                  <>
                    <b>Libur</b>
                    {holiday}
                  </>
                ) : (
                  "Tidak ada pelajaran"
                )}
              </p>
            )}
            {starts.map((start, row) => {
              const here = lessons.filter((item) => item.startTime === start);
              if (!here.length) return null;
              return (
                <div
                  key={start}
                  className="slot"
                  style={{ gridColumn, gridRow: row + 2 }}
                >
                  {here.map((lesson) => {
                    const { title, under } = named(lesson, byClass);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        className="lesson"
                        data-hue={
                          byClass
                            ? classHue(lesson.className)
                            : lookOf(lesson.subjectName).hue
                        }
                        aria-current={
                          isToday(day) && states.get(lesson.id) === "now"
                            ? "time"
                            : undefined
                        }
                        onClick={() => onOpen(day)}
                      >
                        <span className="sr-only">
                          {clock(lesson.startTime)} sampai{" "}
                          {clock(lesson.endTime)}{" "}
                        </span>
                        <b>{title}</b>
                        <span>
                          {withClass && !byClass ? lesson.className : under}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** Narrow screens: pick a day, see that day. */
export function WeekStrip({
  days,
  lessonsOn,
  holidayOn,
  byClass,
  isLoading,
  chosen,
  onChoose,
  note,
  menu,
}: WeekProps & {
  /** The place of the chosen day in `days`. */
  chosen: number;
  onChoose: (index: number) => void;
  /** What there is to do for this lesson. */
  note?: (lesson: ScheduleSummary, day: Date) => string | undefined;
  menu?: (lesson: ScheduleSummary) => ReactNode;
}) {
  const now = useNow();
  const day = days[chosen];
  const holiday = holidayOn(day);
  const lessons = toLessons(lessonsOn(day), now);

  return (
    <div className="week-strip">
      <div className="days">
        {days.map((item, index) => (
          <button
            key={item.toISOString()}
            type="button"
            aria-pressed={index === chosen}
            aria-label={format(item, "EEEE, d MMMM", { locale: id })}
            data-today={isToday(item) || undefined}
            data-holiday={Boolean(holidayOn(item)) || undefined}
            onClick={() => onChoose(index)}
          >
            {format(item, "EEE", { locale: id })}
            <b>{format(item, "d")}</b>
          </button>
        ))}
      </div>
      <h2>
        {format(day, "EEEE, d MMMM", { locale: id })}
        {holiday && lessons.length > 0 ? (
          <span>Libur, {holiday}</span>
        ) : (
          isToday(day) && <span>Hari ini</span>
        )}
      </h2>
      {lessons.length > 0 ? (
        <ol className="list">
          {lessons.map((lesson) => {
            const { title, under } = named(lesson, byClass);
            const state = isToday(day) ? lesson.state : "later";
            const todo = note?.(lesson, day);
            return (
              <li
                key={lesson.id}
                className="list-row"
                data-state={state}
                aria-current={state === "now" ? "time" : undefined}
              >
                <time>
                  {clock(lesson.startTime)}
                  <small>{clock(lesson.endTime)}</small>
                </time>
                {byClass ? (
                  <ClassMark name={lesson.className} />
                ) : (
                  <SubjectMark name={lesson.subjectName} />
                )}
                <div className="what">
                  <strong>{title}</strong>
                  <p>{[under, lesson.room].filter(Boolean).join(", ")}</p>
                  {todo && <p className="todo">{todo}</p>}
                </div>
                {(state === "now" || state === "next" || menu) && (
                  <div className="end">
                    {state === "now" && <em>Sekarang</em>}
                    {state === "next" && <em>Berikutnya</em>}
                    {menu?.(lesson)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        (holiday || !isLoading) && (
          <p className="free" data-holiday={Boolean(holiday) || undefined}>
            {holiday ? (
              <>
                <b>Libur</b>
                {holiday}
              </>
            ) : (
              "Tidak ada pelajaran di hari ini."
            )}
          </p>
        )
      )}
    </div>
  );
}
