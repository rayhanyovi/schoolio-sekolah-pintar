import type { ReactNode } from "react";

/**
 * The top of every page but the home: its name, one line with the numbers that
 * matter there, and the page's buttons.
 */
export function PageHead({
  title,
  facts = [],
  isLoading = false,
  children,
}: {
  title: string;
  facts?: string[];
  isLoading?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {(isLoading || facts.length > 0) && (
          <p>{isLoading ? "Sebentar..." : `${facts.join(", ")}.`}</p>
        )}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
