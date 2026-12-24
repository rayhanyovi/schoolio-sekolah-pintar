import type { CSSProperties } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { POSES, type Person, type Pose } from "./art";
import { Cast } from "./Cast";
import { TONES } from "./EntrySide";

export type TileRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

const LOOK: Record<TileRole, { who: Person; pose: Pose }> = {
  ADMIN: { who: "admin", pose: POSES.adminSaved },
  TEACHER: { who: "teacher", pose: POSES.teacherProud },
  STUDENT: { who: "student", pose: POSES.studentMarked },
  PARENT: { who: "parent", pose: POSES.parentCall },
};

/** Four people to choose from. Pointing at one changes their pose. */
export function RoleTiles({
  roles,
  action,
  busyRole = null,
  busyText = "",
  onPick,
}: {
  roles: { role: TileRole; label: string; text: string }[];
  /** Read out before each label, e.g. "Masuk sebagai". */
  action: string;
  busyRole?: TileRole | null;
  busyText?: string;
  onPick: (role: TileRole) => void;
}) {
  return (
    <div className="roles">
      {roles.map(({ role, label, text }) => {
        const { who, pose } = LOOK[role];
        const isBusy = busyRole === role;
        return (
          <button
            key={role}
            type="button"
            className={`role${isBusy ? " busy" : ""}`}
            style={{ "--tone": TONES[who] } as CSSProperties}
            disabled={Boolean(busyRole)}
            onClick={() => onPick(role)}
          >
            <span className="name">
              <span className="vh">{action} </span>
              {label}
            </span>
            <span className="go-in" aria-hidden="true">
              {isBusy ? <Loader2 className="spin" /> : <ArrowRight />}
            </span>
            <span className="what" aria-live="polite">
              {isBusy ? busyText : text}
            </span>
            <span className="art">
              <Cast who={who} poses={[pose]} eager />
            </span>
          </button>
        );
      })}
    </div>
  );
}
