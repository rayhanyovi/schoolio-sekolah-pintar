"use client";

import { useCallback, useEffect, useState } from "react";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { EventCard } from "@/components/calendar/EventCard";
import { EventFormDialog } from "@/components/calendar/EventFormDialog";
import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "@/lib/handlers/calendar";
import { CalendarEventSummary } from "@/lib/schemas";
import { EVENT_TYPES } from "@/lib/constants";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import {
  addDays,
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
  const { role } = useRoleContext();
  const { toast } = useToast();
  const [events, setEvents] = useState<CalendarEventSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedType, setSelectedType] = useState<string>("all");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEventSummary | null>(null);

  const canEdit = role === "ADMIN" || role === "TEACHER";

  const loadEvents = useCallback(
    async (month: Date) => {
      try {
        setIsLoading(true);
        const from = startOfWeek(startOfMonth(month), {
          weekStartsOn: 1,
        }).toISOString();
        const to = addDays(endOfMonth(month), 7).toISOString();
        const data = await listEvents({ dateFrom: from, dateTo: to });
        setEvents(data);
      } catch (error) {
        toast({
          title: "Gagal memuat acara",
          description:
            error instanceof Error ? error.message : "Terjadi kesalahan",
        });
      } finally {
        setIsLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    loadEvents(currentMonth);
  }, [currentMonth, loadEvents]);

  // Filter events by type
  const filteredEvents = events.filter(
    (e) => selectedType === "all" || e.type === selectedType,
  );

  const handleSubmit = async (data: Partial<CalendarEventSummary>) => {
    try {
      const payload = {
        title: data.title,
        description: data.description,
        date: data.date,
        endDate: data.endDate,
        type: data.type,
        isRecurring: data.isRecurring,
      };
      if (selectedEvent) {
        await updateEvent(selectedEvent.id, payload);
        toast({ title: "Berhasil", description: "Acara berhasil diperbarui" });
      } else {
        await createEvent(payload);
        toast({
          title: "Berhasil",
          description: "Event baru berhasil ditambahkan",
        });
      }
      setSelectedEvent(null);
      await loadEvents(currentMonth);
    } catch (error) {
      toast({
        title: "Gagal menyimpan acara",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteEvent(id);
      toast({ title: "Berhasil", description: "Acara berhasil dihapus" });
      await loadEvents(currentMonth);
    } catch (error) {
      toast({
        title: "Gagal menghapus acara",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleEdit = (event: CalendarEventSummary) => {
    setSelectedEvent(event);
    setFormDialogOpen(true);
  };

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 }),
  });
  const eventsOn = (day: Date) =>
    filteredEvents.filter(
      (event) =>
        startOfDay(event.date) <= day &&
        startOfDay(event.endDate ?? event.date) >= day,
    );
  const monthEvents = filteredEvents
    .filter((event) => isSameMonth(event.date, currentMonth))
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
                canEdit={canEdit}
              />
            ))}
          </List>
        ) : (
          !isLoading && (
            <p className="py-6 text-muted-foreground">
              Tidak ada acara di bulan ini.
            </p>
          )
        )}
      </div>

      {/* Dialog */}
      <EventFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        event={selectedEvent}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
