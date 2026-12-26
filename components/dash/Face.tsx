import Image from "next/image";
import { PORTRAITS, type Person } from "@/components/landing/art";

/** Where the head is in each portrait, with the portrait taken as 300 high. */
const HEADS: Record<Person, { x: number; y: number; size: number }> = {
  student: { x: 48, y: 0, size: 114 },
  teacher: { x: 32, y: 0, size: 126 },
  parent: { x: 44, y: 0, size: 150 },
  admin: { x: 82, y: 0, size: 132 },
};

/** The character's head in a circle. */
export function Face({ who }: { who: Person }) {
  const art = PORTRAITS[who];
  const { x, y, size } = HEADS[who];
  const percent = (value: number) => `${(value / size) * 100}%`;
  return (
    <span className="face" aria-hidden="true">
      <Image
        src={art}
        alt=""
        unoptimized
        style={{
          left: percent(-x),
          top: percent(-y),
          width: percent((300 * art.width) / art.height),
        }}
      />
    </span>
  );
}
