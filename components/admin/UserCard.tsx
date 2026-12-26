"use client";

import { PersonMark } from "@/components/dash/marks";
import { Row, RowMenu, type RowAction } from "@/components/dash/List";

export function UserCard({
  name,
  detail,
  note,
  actions = [],
}: {
  name: string;
  detail: (string | null | undefined | false)[];
  /** What stands at the end of the row: a class, or whose parent they are. */
  note?: string;
  actions?: (RowAction | false | undefined)[];
}) {
  return (
    <Row before={<PersonMark name={name} />} title={name} detail={detail}>
      {note && <span className="count">{note}</span>}
      <RowMenu about={name} actions={actions} />
    </Row>
  );
}
