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
  dueLabel,
  isLate,
  statusOn,
  STATUS_WORDS,
  weekOf,
  type Lesson,
} from "./day";

/* ---- the big panel on top ---- */

export type News = {
  /** What matters most today, said by the person. */
  says: string;
  text: string;
  pose?: Pose;
  action?: { label: string; href: string };
};

export function Today({
  who,
  poses,
  name,
  news,
}: {
  who: Person;
  poses: readonly Pose[];
  name: string;
  /** Null while it is still loading. */
  news: News | null;
}) {
  return (
    <section className="panel" aria-busy={!news}>
      <div className="words">
        <h1 key={news?.says ?? ""}>
          {news?.says ? (
            <>
              <small>Halo, {name}.</small> {news.says}
            </>
          ) : (
            `Halo, ${name}.`
          )}
        </h1>
        <p>{news?.text ?? "Sebentar, kabar hari ini sedang dimuat."}</p>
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
      <div className="row">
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
  from: UseQueryResult<unknown>[];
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
}: {
  lessons: Lesson[];
  detail: (lesson: Lesson) => string;
  tag?: (lesson: Lesson) => ReactNode;
}) {
  if (!lessons.length) {
    return <p className="none">Tidak ada pelajaran hari ini.</p>;
  }
  return (
    <ol className="lessons">
      {lessons.map((lesson) => (
        <li
          key={lesson.id}
          className={lesson.state}
          aria-current={lesson.state === "now" ? "time" : undefined}
        >
          <time>{clock(lesson.startTime)}</time>
          <div>
            <b>{lesson.subjectName}</b>
            <span>{detail(lesson)}</span>
          </div>
          {tag?.(lesson) ??
            (lesson.state === "now" ? (
              <em className="dark">Sekarang</em>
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
  limit = 4,
}: {
  tasks: AssignmentSummary[];
  now: Date;
  none: string;
  limit?: number;
}) {
  if (!tasks.length) return <p className="none">{none}</p>;
  return (
    <>
      <ul className="tasks">
        {tasks.slice(0, limit).map((task) => (
          <li key={task.id}>
            <div>
              <b>{task.title}</b>
              <span>{task.subjectName}</span>
            </div>
            <em className={isLate(task.dueDate, now) ? "late" : undefined}>
              {dueLabel(task.dueDate, now)}
            </em>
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
    <ul className="marks">
      {grades.slice(0, 3).map((item) => (
        <li key={item.id}>
          <strong>
            {item.grade?.toLocaleString("id-ID", { maximumFractionDigits: 1 })}
          </strong>
          <div>
            <b>{item.assignmentTitle}</b>
            <span>{item.subjectName}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

const STATUS_ICONS = { PRESENT: Check, PERMIT: Minus, SICK: Plus, ABSENT: X };

/** Monday to Saturday, one mark a day. */
export function Week({
  records,
  now,
}: {
  records: AttendanceRecordSummary[];
  now: Date;
}) {
  return (
    <ol className="week">
      {weekOf(now).map((day) => {
        const status = statusOn(records, day);
        const Icon = status && STATUS_ICONS[status];
        return (
          <li
            key={dateKey(day)}
            className={status?.toLowerCase()}
            aria-current={dateKey(day) === dateKey(now) ? "date" : undefined}
          >
            <b>{format(day, "EEE", { locale: indonesian })}</b>
            <i>{Icon && <Icon aria-hidden="true" />}</i>
            <span>
              {status ? (
                STATUS_WORDS[status]
              ) : (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="vh">Belum ada data</span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
