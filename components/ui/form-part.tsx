import type { ReactNode } from "react";

/** Satu bagian formulir: judulnya di kiri, isiannya di kanan. */
export function FormPart({
  title,
  hint,
  isUneven = false,
  children,
}: {
  title: string;
  hint?: string;
  /** Kolom pertama lebih lebar, untuk isian yang panjang. */
  isUneven?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="form-part">
      <div>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      <div className={isUneven ? "fields uneven" : "fields"}>{children}</div>
    </section>
  );
}
