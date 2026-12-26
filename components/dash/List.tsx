"use client";

import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** One white card with a line between its rows. */
export function List({ children }: { children: ReactNode }) {
  return <div className="list">{children}</div>;
}

export function Row({
  before,
  title,
  onOpen,
  detail,
  text,
  children,
  className,
}: {
  before?: ReactNode;
  title: string;
  onOpen?: () => void;
  /** Plain facts, joined by a comma. Empty ones are left out. */
  detail?: (string | null | undefined | false)[];
  text?: string | null;
  /** What stands at the end of the row. */
  children?: ReactNode;
  className?: string;
}) {
  const facts = (detail ?? []).filter(Boolean).join(", ");
  return (
    <div className={cn("list-row", className)}>
      {before}
      <div className="what">
        {onOpen ? (
          <button type="button" onClick={onOpen}>
            {title}
          </button>
        ) : (
          <strong>{title}</strong>
        )}
        {facts && <p>{facts}</p>}
        {text && <p className="text">{text}</p>}
      </div>
      {children && <div className="end">{children}</div>}
    </div>
  );
}

export type RowAction = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
};

/** The row's own menu. Always visible, so it also works on a phone. */
export function RowMenu({
  about,
  actions,
}: {
  about: string;
  actions: (RowAction | false | undefined | null | "" | 0)[];
}) {
  const shown = actions.filter((action): action is RowAction =>
    Boolean(action),
  );
  if (shown.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="row-menu"
          aria-label={`Pilihan untuk ${about}`}
        >
          <MoreHorizontal aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {shown.map((action) => (
          <DropdownMenuItem
            key={action.label}
            onSelect={action.onSelect}
            className={
              action.danger
                ? "text-destructive focus:text-destructive"
                : undefined
            }
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
