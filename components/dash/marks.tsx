import { format } from "date-fns";
import { id } from "date-fns/locale";
import { lookOf, type Hue } from "./subject-icons";

/*
 * What stands in front of a row, so a page can be read without reading every
 * line. All of them repeat what the row says in words.
 */

export function SubjectMark({ name }: { name: string }) {
  const { icon: Picture, hue } = lookOf(name);
  return (
    <span className="mark" data-hue={hue} aria-hidden="true">
      <Picture />
    </span>
  );
}

const HUES: Hue[] = ["sky", "green", "sun", "pink"];

/** "XI MIPA 1" is XI, "8B" is 8. */
const levelOf = (className: string) =>
  className
    .trim()
    .match(/^(\d+|[ivx]+\b)/i)?.[0]
    .toUpperCase() ?? "";

const LEVELS = ["X", "XI", "XII", "VII", "VIII", "IX"];

/** One colour per level, the same on every page. */
export const classHue = (className: string): Hue => {
  const level = levelOf(className);
  const place = LEVELS.includes(level)
    ? LEVELS.indexOf(level) % 3
    : (Number(level) || 0) % 3;
  return HUES[place];
};

export function ClassMark({ name }: { name: string }) {
  return (
    <span className="mark" data-hue={classHue(name)} aria-hidden="true">
      <b>{levelOf(name) || name.trim().charAt(0).toUpperCase()}</b>
    </span>
  );
}

/** The first letters of a name, always in the same colour for that name. */
export function PersonMark({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : ""]
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return (
    <span className="mark person" data-hue={HUES[sum % 4]} aria-hidden="true">
      <b>{letters}</b>
    </span>
  );
}

/** A leaf from a calendar. */
export function DateMark({ date, hue }: { date: Date; hue: Hue }) {
  return (
    <span className="mark date" data-hue={hue} aria-hidden="true">
      <b>{format(date, "d")}</b>
      <small>{format(date, "MMM", { locale: id })}</small>
    </span>
  );
}

/** The colour of each kind of event in the school calendar. */
export const EVENT_HUES: Record<string, Hue> = {
  HOLIDAY: "pink",
  ACADEMIC: "sky",
  ACTIVITY: "green",
  DEADLINE: "sun",
};

export const STATUS_HUES: Record<string, Hue> = {
  PRESENT: "green",
  SICK: "sun",
  PERMIT: "sky",
  ABSENT: "pink",
};
const LETTERS: Record<string, string> = {
  PRESENT: "H",
  SICK: "S",
  PERMIT: "I",
  ABSENT: "A",
};

/** The letter teachers write in the attendance book. */
export function StatusMark({ status }: { status: string }) {
  return (
    <span className="mark" data-hue={STATUS_HUES[status]} aria-hidden="true">
      <b>{LETTERS[status]}</b>
    </span>
  );
}
