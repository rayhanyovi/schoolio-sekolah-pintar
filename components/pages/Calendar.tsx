"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { EventCard } from "@/components/calendar/EventCard";
import {
  EventFormDialog,
  type EventFormValues,
} from "@/components/calendar/EventFormDialog";
import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "@/lib/handlers/calendar";
import { CalendarEventSummary } from "@/lib/schemas";
import { EVENT_TYPES } from "@/lib/constants";
import { getErrorMessage } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { id } from "date-fns/locale";

export default function AcademicCalendar() {
  const { role, userId } = useRoleContext();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedType, setSelectedType] = useState<string>("all");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEventSummary | null>(null);

  const canEdit = role === "ADMIN" || role === "TEACHER";

  const from = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
  const to = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
  const eventsQuery = useQuery({
    queryKey: ["calendar", userId, format(currentMonth, "yyyy-MM")],
    queryFn: () =>
      listEvents({ dateFrom: from.toISOString(), dateTo: to.toISOString() }),
    staleTime: 0,
  });
  const events = eventsQuery.data ?? [];
  const isLoading = eventsQuery.isPending;
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: ["calendar", userId] });

  // Filter events by type
  const filteredEvents = events.filter(
    (e) => selectedType === "all" || e.type === selectedType,
  );

  const handleSubmit = async (data: EventFormValues) => {
    if (selectedEvent) await updateEvent(selectedEvent.id, data);
    else await createEvent(data);
    toast({ title: selectedEvent ? "Acara diperbarui" : "Acara ditambahkan" });
    // Acara di bulan lain langsung kelihatan setelah disimpan.
    const start = new Date(`${data.date}T00:00:00`);
    if (!selectedEvent && !isSameMonth(start, currentMonth)) {
      setCurrentMonth(start);
    }
    if (selectedType !== "all" && selectedType !== data.type) {
      setSelectedType("all");
    }
    await reload();
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteEvent(id);
      toast({ title: "Acara dihapus" });
      await reload();
    } catch (error) {
      toast({
        title: "Acara belum terhapus",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  };

  const handleEdit = (event: CalendarEventSummary) => {
    setSelectedEvent(event);
    setFormDialogOpen(true);
  };

  const days = eachDayOfInterval({ start: from, end: to });
  const eventsOn = (day: Date) =>
    filteredEvents.filter(
      (event) =>
        startOfDay(event.date) <= day &&
        startOfDay(event.endDate ?? event.date) >= day,
    );
  const monthEvents = filteredEvents
    .filter(
      (event) =>
        startOfDay(event.date) <= endOfMonth(currentMonth) &&
        startOfDay(event.endDate ?? event.date) >= startOfMonth(currentMonth),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  return (
    <div className="space-y-6">
      <PageHead
        title="Kalender"
        facts={[
          `${monthEvents.length} acara di ${format(currentMonth, "MMMM", { locale: id })}`,
        ]}
        isLoading={isLoading}
      >
        {canEdit && (
          <Button
            onClick={() => {
              setSelectedEvent(null);
              setFormDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Tambah acara
          </Button>
        )}
      </PageHead>

      <Tabs value={selectedType} onValueChange={setSelectedType}>
        <TabsList>
          <TabsTrigger value="all">Semua</TabsTrigger>
          {Object.entries(EVENT_TYPES).map(([key, label]) => (
            <TabsTrigger key={key} value={key}>
              <i className="event-dot" data-type={key} aria-hidden />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="month">
          <header>
            <h2>{format(currentMonth, "MMMM yyyy", { locale: id })}</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </header>
          <div className="days">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((name) => (
              <b key={name}>{name}</b>
            ))}
            {days.map((day) => (
              <div
                key={day.toISOString()}
                data-outside={!isSameMonth(day, currentMonth) || undefined}
                data-today={isToday(day) || undefined}
              >
                <time dateTime={format(day, "yyyy-MM-dd")}>
                  {format(day, "d")}
                </time>
                {eventsOn(day).map((event) => (
                  <span
                    key={event.id}
                    data-type={event.type}
                    title={event.title}
                  >
                    {event.title}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </section>

        {monthEvents.length > 0 ? (
          <List>
            {monthEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onEdit={handleEdit}
                onDelete={handleDelete}
                canEdit={
                  role === "ADMIN" || (canEdit && event.createdBy === userId)
                }
              />
            ))}
          </List>
        ) : (
          !isLoading && (
            <p className="py-6 text-muted-foreground">
              {eventsQuery.isError
                ? getErrorMessage(eventsQuery.error, "Acara belum bisa dimuat.")
                : selectedType === "all"
                  ? "Tidak ada acara di bulan ini."
                  : "Tidak ada acara jenis ini di bulan ini."}
            </p>
          )
        )}
      </div>

      {/* Dialog */}
      <EventFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        event={selectedEvent}
        day={isSameMonth(new Date(), currentMonth) ? new Date() : startOfMonth(currentMonth)}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
