import type { CSSProperties } from "react";
import Link from "next/link";
import type { Person, Pose } from "./art";
import { Cast } from "./Cast";

/** The colour each person stands in, here and on the role tiles. */
export const TONES: Record<Person, string> = {
  admin: "var(--pink)",
  teacher: "var(--sun)",
  student: "var(--green)",
  parent: "var(--sky)",
};

/** Who stands beside the form, in which pose, saying what. */
export type Scene = { who: Person; pose?: Pose; says: string };

/**
 * The panel beside a form. `cast` lists everyone the page can show with all
 * their poses, so the pictures are ready when the scene changes.
 */
export function EntrySide({
  cast,
  scene,
  first,
}: {
  cast: Partial<Record<Person, readonly Pose[]>>;
  scene: Scene;
  /** Whose portrait to load right away. */
  first?: Person;
}) {
  return (
    <div className="side" style={{ "--tone": TONES[scene.who] } as CSSProperties}>
      <Link className="logo" href="/">
        schoolio
      </Link>
      <div className="says" key={scene.says} aria-hidden="true">
        {scene.says}
      </div>
      {(Object.keys(cast) as Person[]).map((who) => {
        const poses = cast[who] ?? [];
        return (
          <Cast
            key={who}
            who={who}
            poses={poses}
            active={
              who !== scene.who
                ? -1
                : scene.pose
                  ? poses.indexOf(scene.pose) + 1
                  : 0
            }
            eager={who === first}
          />
        );
      })}
    </div>
  );
}
