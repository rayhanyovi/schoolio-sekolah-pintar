import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import { Eye, EyeOff } from "lucide-react";

type Shared = { id: string; label: string; hint?: ReactNode };

const Hint = ({ id, hint }: Pick<Shared, "id" | "hint">) =>
  hint ? (
    <p className="hint" id={`${id}-hint`}>
      {hint}
    </p>
  ) : null;

export function Field({
  label,
  hint,
  ...input
}: Shared & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label htmlFor={input.id}>{label}</label>
      <input {...input} aria-describedby={hint ? `${input.id}-hint` : undefined} />
      <Hint id={input.id} hint={hint} />
    </div>
  );
}

export function TextArea({
  label,
  hint,
  ...area
}: Shared & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className="field">
      <label htmlFor={area.id}>{label}</label>
      <textarea
        rows={2}
        {...area}
        aria-describedby={hint ? `${area.id}-hint` : undefined}
      />
      <Hint id={area.id} hint={hint} />
    </div>
  );
}

export function PasswordField({
  label,
  hint,
  aside,
  shown,
  onToggle,
  ...input
}: Shared &
  Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
    /** Sits at the end of the label's line. */
    aside?: ReactNode;
    shown: boolean;
    /** Leave out on a repeat field: it follows the first one's button. */
    onToggle?: () => void;
  }) {
  return (
    <div className="field">
      <div className="row">
        <label htmlFor={input.id}>{label}</label>
        {aside}
      </div>
      <div className="secret">
        <input
          {...input}
          type={shown ? "text" : "password"}
          aria-describedby={hint ? `${input.id}-hint` : undefined}
        />
        {onToggle && (
          <button
            type="button"
            aria-label={
              shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
            }
            onClick={onToggle}
          >
            {shown ? <EyeOff size={22} /> : <Eye size={22} />}
          </button>
        )}
      </div>
      <Hint id={input.id} hint={hint} />
    </div>
  );
}
