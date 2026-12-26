"use client";

import { format } from "date-fns";
import { id } from "date-fns/locale";
import { DateMark } from "@/components/dash/marks";
import { Row, RowMenu } from "@/components/dash/List";
import { EVENT_TYPES, type EventType } from "@/lib/constants";
import type { CalendarEventSummary } from "@/lib/schemas";

interface EventCardProps {
  event: CalendarEventSummary;
  onEdit: (event: CalendarEventSummary) => void;
  onDelete: (id: string) => void;
  canEdit: boolean;
}

const HUES = {
  HOLIDAY: "pink",
  ACADEMIC: "sky",
  ACTIVITY: "green",
  DEADLINE: "sun",
} as const;

const day = (date: Date) => format(date, "d MMMM yyyy", { locale: id });

export function EventCard({
  event,
  onEdit,
  onDelete,
  canEdit,
}: EventCardProps) {
  return (
    <Row
      before={
        <DateMark date={event.date} hue={HUES[event.type as EventType]} />
      }
      title={event.title}
      detail={[
        EVENT_TYPES[event.type as EventType],
        event.endDate && day(event.endDate) !== day(event.date)
          ? `${day(event.date)} sampai ${day(event.endDate)}`
          : day(event.date),
      ]}
      text={event.description}
    >
      {canEdit && (
        <RowMenu
          about={event.title}
          actions={[
            { label: "Ubah", onSelect: () => onEdit(event) },
            {
              label: "Hapus",
              onSelect: () => onDelete(event.id),
              danger: true,
            },
          ]}
        />
      )}
    </Row>
  );
}
