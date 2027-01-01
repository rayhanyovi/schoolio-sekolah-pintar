import type { ReactNode } from "react";

/**
 * The top of every page but the home: its name, one line with the numbers that
 * matter there, and the page's buttons.
 */
export function PageHead({
  title,
  picture,
  facts = [],
  isLoading = false,
  children,
}: {
  title: string;
  /** Stands in front of the title. */
  picture?: ReactNode;
  facts?: string[];
  isLoading?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className={picture ? "titled" : undefined}>
        {picture}
        <div>
          <h1>{title}</h1>
          {(isLoading || facts.length > 0) && (
            <p>{isLoading ? "Sebentar..." : `${facts.join(", ")}.`}</p>
          )}
        </div>
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
