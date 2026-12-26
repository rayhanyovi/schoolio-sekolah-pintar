"use client";

import { useId, type ReactNode } from "react";
import Link from "next/link";
import type { UseQueryResult } from "@tanstack/react-query";
import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { Check, Minus, Plus, X } from "lucide-react";
import type { Person, Pose } from "@/components/landing/art";
import { Cast } from "@/components/landing/Cast";
import type {
  AssignmentSummary,
  AttendanceRecordSummary,
  GradeSummary,
} from "@/lib/schemas";
import {
  clock,
  dateKey,
  dayRange,
  dueLabel,
  isLate,
  statusOn,
  STATUS_WORDS,
  weekOf,
  type Lesson,
  type Status,
} from "./day";
import { DateMark, EVENT_HUES, SubjectMark } from "./marks";
import { useEvents } from "./useHome";

/* ---- the top of the page ---- */

export function Hello({ name, text }: { name: string; text: string }) {
  return (
    <header className="hello">
      <h1>Halo, {name}</h1>
      <p>{text}</p>
    </header>
  );
}

export type News = {
  /** Why this is on top, in a few words. */
  why?: string;
  says: string;
  text: string;
  pose?: Pose;
  action?: { label: string; href: string };
};

/** The one coloured card: the thing to do first, with the page's one button. */
export function First({
  who,
  poses,
  news,
}: {
  who: Person;
  poses: readonly Pose[];
  /** Null while it is still loading. */
  news: News | null;
}) {
  return (
    <section className="first" aria-busy={!news}>
      <div>
        {news?.why && <p>{news.why}</p>}
        <h2>{news?.says ?? "Sebentar..."}</h2>
        {news?.text && <p>{news.text}</p>}
        {news?.action && (
          <Link className="btn" href={news.action.href}>
            {news.action.label}
          </Link>
        )}
      </div>
      <Cast
        who={who}
        poses={poses}
        active={news?.pose ? poses.indexOf(news.pose) + 1 : 0}
        eager
      />
    </section>
  );
}

/* ---- boxes ---- */

export function Box({
  title,
  link,
  className = "",
  children,
}: {
  title: string;
  link?: { label: string; href: string };
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`box ${className}`} aria-labelledby={id}>
      <div className="head">
        <h2 id={id}>{title}</h2>
        {link && (
          <Link className="plain" href={link.href}>
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Waits for the data a box needs, or says that it did not arrive. */
export function Loaded({
  from,
  children,
}: {
  from: Pick<UseQueryResult, "isError" | "isPending" | "refetch">[];
  children: () => ReactNode;
}) {
  const failed = from.filter((query) => query.isError);
  if (failed.length) {
    return (
      <p className="none">
        Belum bisa dimuat.{" "}
        <button
          type="button"
          className="plain"
          onClick={() => failed.forEach((query) => void query.refetch())}
        >
          Coba lagi
        </button>
      </p>
    );
  }
  if (from.some((query) => query.isPending)) {
    return (
      <div className="wait" role="status">
        <span className="vh">Sebentar...</span>
        <i />
        <i />
        <i />
      </div>
    );
  }
  return children();
}

/* ---- lists ---- */

export function Lessons({
  lessons,
  detail,
  tag,
  dayOff,
  mark = (lesson) => <SubjectMark name={lesson.subjectName} />,
}: {
  lessons: Lesson[];
  /** Why there is no school today. */
  dayOff?: string;
  detail: (lesson: Lesson) => string;
  tag?: (lesson: Lesson) => ReactNode;
  /** The picture in front. */
  mark?: (lesson: Lesson) => ReactNode;
}) {
  if (!lessons.length) {
    return <p className="none">{dayOff || "Tidak ada pelajaran hari ini."}</p>;
  }
  // Once the day is over nothing is left to point at, so nothing fades.
  const isOver = lessons.every((lesson) => lesson.state === "done");
  return (
    <ol className="rows lessons">
      {lessons.map((lesson) => (
        <li
          key={lesson.id}
          className={isOver ? undefined : lesson.state}
          aria-current={lesson.state === "now" ? "time" : undefined}
        >
          <time>
            {clock(lesson.startTime)}
            <small>{clock(lesson.endTime)}</small>
          </time>
          {mark(lesson)}
          <div>
            <b>{lesson.subjectName}</b>
            <span>{detail(lesson)}</span>
          </div>
          {tag?.(lesson) ??
            (lesson.state === "now" ? (
              <em>Sekarang</em>
            ) : lesson.state === "next" ? (
              <em>Berikutnya</em>
            ) : null)}
        </li>
      ))}
    </ol>
  );
}

export function Tasks({
  tasks,
  now,
  none,
  limit = 5,
  href,
  detail = (task) => task.subjectName,
  mark = (task) => <SubjectMark name={task.subjectName} />,
  isNarrow = false,
}: {
  tasks: AssignmentSummary[];
  now: Date;
  none: string;
  limit?: number;
  /** Where a title leads, for people who can open the assignment. */
  href?: (task: AssignmentSummary) => string;
  detail?: (task: AssignmentSummary) => string;
  /** The picture in front. */
  mark?: (task: AssignmentSummary) => ReactNode;
  /** In the side column the date goes under the title. */
  isNarrow?: boolean;
}) {
  if (!tasks.length) return <p className="none">{none}</p>;
  return (
    <>
      <ul className="rows">
        {tasks.slice(0, limit).map((task) => (
          <li key={task.id}>
            {mark(task)}
            <div>
              <b>
                {href ? (
                  <Link href={href(task)}>{task.title}</Link>
                ) : (
                  task.title
                )}
              </b>
              <span>
                {detail(task)}
                {isNarrow && `, ${dueLabel(task.dueDate, now)}`}
              </span>
            </div>
            {!isNarrow && (
              <em className={isLate(task.dueDate, now) ? "late" : undefined}>
                {dueLabel(task.dueDate, now)}
              </em>
            )}
          </li>
        ))}
      </ul>
      <Rest count={tasks.length - limit} />
    </>
  );
}

export const Rest = ({ count }: { count: number }) =>
  count > 0 ? <p className="rest">dan {count} lainnya</p> : null;

export function Marks({ grades }: { grades: GradeSummary[] }) {
  if (!grades.length) return <p className="none">Belum ada nilai.</p>;
  return (
    <ul className="rows">
      {grades.slice(0, 4).map((item) => (
        <li key={item.id}>
          <SubjectMark name={item.subjectName} />
          <div>
            <b>{item.assignmentTitle}</b>
            <span>{item.subjectName}</span>
          </div>
          <strong>
            {item.grade?.toLocaleString("id-ID", { maximumFractionDigits: 1 })}
          </strong>
        </li>
      ))}
    </ul>
  );
}

/** What is coming up in the school calendar. */
export function Coming({ userId, now }: { userId: string; now: Date }) {
  const events = useEvents(userId, now);
  return (
    <Box
      title="Segera datang"
      link={{ label: "Kalender", href: "/dashboard/calendar" }}
    >
      <Loaded from={[events]}>
        {() =>
          events.data?.length ? (
            <ul className="rows coming">
              {[...events.data]
                .sort((a, b) => a.date.getTime() - b.date.getTime())
                .slice(0, 4)
                .map((event) => (
                  <li key={event.id}>
                    <DateMark date={event.date} hue={EVENT_HUES[event.type]} />
                    <div>
                      <b>{event.title}</b>
                      <span>{dayRange(event.date, event.endDate)}</span>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="none">Belum ada acara sampai sebulan ke depan.</p>
          )
        }
      </Loaded>
    </Box>
  );
}

const STATUS_ICONS = { PRESENT: Check, PERMIT: Minus, SICK: Plus, ABSENT: X };

/** Monday to Saturday, one mark a day, with the total in words. */
export function Week({
  records,
  now,
}: {
  records: AttendanceRecordSummary[];
  now: Date;
}) {
  const days = weekOf(now).map((day) => ({
    day,
    status: statusOn(records, day),
  }));
  const totals = (Object.keys(STATUS_WORDS) as Status[])
    .map((status) => ({
      status,
      count: days.filter((item) => item.status === status).length,
    }))
    .filter((item) => item.count);
  return (
    <>
      <ol className="week">
        {days.map(({ day, status }) => {
          const Icon = status && STATUS_ICONS[status];
          return (
            <li
              key={dateKey(day)}
              className={status?.toLowerCase()}
              aria-current={dateKey(day) === dateKey(now) ? "date" : undefined}
            >
              <span>{format(day, "EEE", { locale: indonesian })}</span>
              <i>{Icon && <Icon aria-hidden="true" />}</i>
              <span className="vh">
                {status ? STATUS_WORDS[status] : "Belum ada data"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="sum">
        {totals.length
          ? `${totals
              .map((item) => `${STATUS_WORDS[item.status]} ${item.count} hari`)
              .join(", ")}.`
          : "Belum ada absensi minggu ini."}
      </p>
    </>
  );
}
