import type { CSSProperties } from "react";
import Image from "next/image";
import { PORTRAITS, type Person, type Pose } from "./art";

/**
 * One person with every pose they take. Pose 0 is the usual portrait. On the
 * landing scenes.ts swaps the poses; elsewhere `active` picks one.
 */
export function Cast({
  who,
  alt = "",
  className = "",
  poses,
  active,
  eager = false,
}: {
  who: Person;
  alt?: string;
  className?: string;
  poses: readonly Pose[];
  active?: number;
  /** Load the portrait right away: it is on screen when the page opens. */
  eager?: boolean;
}) {
  const base = PORTRAITS[who];
  const shown = (i: number) =>
    active === undefined
      ? i === 0
        ? "on"
        : undefined
      : i === active
        ? "on hop"
        : undefined;
  return (
    <span
      className={`cast ${className}`}
      style={
        {
          aspectRatio: `${base.width}/${base.height}`,
          "--tall": base.height / base.width,
        } as CSSProperties
      }
    >
      <Image
        src={base}
        alt={alt}
        className={shown(0)}
        loading={eager ? "eager" : "lazy"}
        unoptimized
      />
      {poses.map((pose, i) => (
        <Image
          key={pose.src.src}
          src={pose.src}
          alt=""
          className={shown(i + 1)}
          style={{ left: `${pose.left}%`, width: `${pose.width}%` }}
          unoptimized
        />
      ))}
    </span>
  );
}
