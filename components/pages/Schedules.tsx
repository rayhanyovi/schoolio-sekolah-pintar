"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  addDays,
  eachDayOfInterval,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  isSameWeek,
  isSunday,
  startOfWeek,
} from "date-fns";
import { id } from "date-fns/locale";
import { RowMenu } from "@/components/dash/List";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { ClassMark, SubjectMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { WeekStrip, WeekTable } from "@/components/schedules/Week";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getErrorMessage } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DAYS_OF_WEEK, DayOfWeek, ROLES } from "@/lib/constants";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from "lucide-react";
import { useFrozen } from "@/hooks/use-frozen";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import { holidayOn, outsideSemester } from "@/lib/day-off";
import { listAcademicYears } from "@/lib/handlers/academic-years";
import { listEvents } from "@/lib/handlers/calendar";
import { listAssignments } from "@/lib/handlers/assignments";
import { listClasses } from "@/lib/handlers/classes";
import {
  createTeacherAttendance,
  listAttendanceSessions,
  listTeacherAttendance,
  updateAttendanceSession,
} from "@/lib/handlers/attendance";
import {
  createSchedule,
  deleteSchedule,
  listSchedules,
  updateSchedule,
} from "@/lib/handlers/schedules";
import { getScheduleTemplates } from "@/lib/handlers/settings";
import { listSubjects } from "@/lib/handlers/subjects";
import {
  listTeachers,
} from "@/lib/handlers/users";
import {
  AssignmentSummary,
  ClassSummary,
  ScheduleSummary,
  ScheduleTemplateSummary,
  SubjectSummary,
  AttendanceSessionSummary,
  TeacherAttendanceSummary,
  UserSummary,
} from "@/lib/schemas";

// Map JS day (0=Sun, 1=Mon, etc.) to our DayOfWeek
const getDayOfWeek = (date: Date): DayOfWeek | null => {
  const jsDay = date.getDay();
  const mapping: Record<number, DayOfWeek> = {
    1: "MON",
    2: "TUE",
    3: "WED",
    4: "THU",
    5: "FRI",
    6: "SAT",
  };
  return mapping[jsDay] || null;
};

const getSchedulesForDate = (
  date: Date,
  schedules: ScheduleSummary[],
): ScheduleSummary[] => {
  const dayOfWeek = getDayOfWeek(date);
  if (!dayOfWeek) return [];
  return schedules
    .filter((s) => s.dayOfWeek === dayOfWeek)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
};

/** Tugas pelajaran ini yang belum lewat batasnya di hari itu. */
const tasksFor = (
  lesson: ScheduleSummary,
  date: Date,
  assignments: AssignmentSummary[],
) =>
  assignments.filter(
    (task) =>
      task.status === "ACTIVE" &&
      task.subjectId === lesson.subjectId &&
      task.classIds.includes(lesson.classId) &&
      (isAfter(task.dueDate, date) || isSameDay(task.dueDate, date)),
  );

const toMinutes = (value: string) => {
  if (!value) return null;
  const [hours, minutes] = value.split(":").map((part) => Number(part));
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
};

const hasTimeOverlap = (
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) => {
  const aStart = toMinutes(startA);
  const aEnd = toMinutes(endA);
  const bStart = toMinutes(startB);
  const bEnd = toMinutes(endB);
  if (aStart === null || aEnd === null || bStart === null || bEnd === null) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
};

/** Di hari Minggu, pekan yang dicari orang adalah pekan besok. */
const currentWeek = () => {
  const now = new Date();
  return isSunday(now) ? addDays(now, 1) : now;
};

type ScheduleFormState = {
  classId: string;
  subjectId: string;
  teacherId: string;
  dayOfWeek: DayOfWeek | "";
  startTemplateId: string;
  endTemplateId: string;
  startTime: string;
  endTime: string;
  room: string;
};

const createEmptyScheduleForm = (classId?: string): ScheduleFormState => ({
  classId: classId ?? "",
  subjectId: "",
  teacherId: "none",
  dayOfWeek: "",
  startTemplateId: "",
  endTemplateId: "",
  startTime: "",
  endTime: "",
  room: "",
});

export default function Schedules() {
  const { role } = useRoleContext();
  const { toast } = useToast();
  const isAdmin = role === ROLES.ADMIN;
  // Orang tua melihat jadwal satu anak, seperti di halaman lain.
  const viewed = useViewedStudent();
  const [weekOf, setWeekOf] = useState(currentWeek);
  /** Hari yang dibuka di layar sempit: 0 Senin, 5 Sabtu. */
  const [dayIndex, setDayIndex] = useState(() => currentWeek().getDay() - 1);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [validationSchedules, setValidationSchedules] = useState<
    ScheduleSummary[]
  >([]);
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [scheduleTemplates, setScheduleTemplates] = useState<
    ScheduleTemplateSummary[]
  >([]);
  // Null sampai daftar kelasnya ada, supaya jadwal semua kelas tidak sempat tampil.
  const [pickedClassId, setSelectedClassId] = useState<string | null>(null);
  const selectedClassId = pickedClassId ?? "all";
  const isWaitingForClasses = isAdmin && pickedClassId === null;
  const latestLoad = useRef(0);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  /** The lesson being changed; null while adding a new one. */
  const [editing, setEditing] = useState<ScheduleSummary | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLookupLoading, setIsLookupLoading] = useState(false);
  const [todaySessions, setTodaySessions] = useState<
    AttendanceSessionSummary[]
  >([]);
  const [todayTeacherAttendance, setTodayTeacherAttendance] = useState<
    TeacherAttendanceSummary[]
  >([]);
  const [assignMap, setAssignMap] = useState<Record<string, string>>({});
  const [isAssigningSubstitute, setIsAssigningSubstitute] = useState(false);
  const [formData, setFormData] = useState<ScheduleFormState>(() =>
    createEmptyScheduleForm(),
  );
  const shownEditing = useFrozen(isCreateOpen, editing);
  const lessonTemplates = scheduleTemplates.filter((slot) => !slot.isBreak);
  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const loadSchedules = useCallback(async () => {
    if (isWaitingForClasses) return;
    // Hanya jawaban permintaan terakhir yang dipakai.
    const load = ++latestLoad.current;
    setIsLoading(true);
    try {
      // Server sudah membatasi: guru jadwalnya sendiri, siswa kelasnya, orang
      // tua kelas anak-anaknya.
      const rows = await listSchedules(
        isAdmin && selectedClassId !== "all"
          ? { classId: selectedClassId }
          : undefined,
      );
      if (load !== latestLoad.current) return;
      setSchedules(rows);
    } catch (error) {
      if (load !== latestLoad.current) return;
      setSchedules([]);
      toast({
        title: "Jadwal belum bisa dimuat",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      if (load === latestLoad.current) setIsLoading(false);
    }
  }, [isAdmin, isWaitingForClasses, selectedClassId, toast]);

  // Jadwal kelas sebelumnya tidak ikut tampil di kelas yang baru dipilih.
  useEffect(() => {
    setSchedules([]);
  }, [selectedClassId]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    let isActive = true;
    const loadAssignments = async () => {
      try {
        const assignmentData = await listAssignments();
        if (!isActive) return;
        setAssignments(assignmentData);
      } catch (error) {
        if (!isActive) return;
        toast({
          title: "Gagal memuat tugas",
          description: getErrorMessage(error, "Tugas tidak dapat dimuat"),
        });
      }
    };
    loadAssignments();
    return () => {
      isActive = false;
    };
  }, [toast]);

  useEffect(() => {
    if (!isAdmin) return;
    let isActive = true;
    const loadTodayData = async () => {
      try {
        const [sessions, attendance] = await Promise.all([
          listAttendanceSessions({ date: todayStr }),
          listTeacherAttendance({ dateFrom: todayStr, dateTo: todayStr }),
        ]);
        if (!isActive) return;
        setTodaySessions(sessions);
        setTodayTeacherAttendance(attendance);
      } catch {
        if (!isActive) return;
        setTodaySessions([]);
        setTodayTeacherAttendance([]);
      }
    };
    loadTodayData();
    return () => {
      isActive = false;
    };
  }, [isAdmin, todayStr]);

  useEffect(() => {
    if (!isAdmin) return;
    let isActive = true;
    const loadLookups = async () => {
      setIsLookupLoading(true);
      try {
        const [classData, subjectData, teacherData, templateData] =
          await Promise.all([
            listClasses(),
            listSubjects(),
            listTeachers(),
            getScheduleTemplates(),
          ]);
        if (!isActive) return;
        setClasses(classData);
        // one class reads as a timetable; "Semua kelas" is still in the list
        setSelectedClassId((now) => now ?? classData[0]?.id ?? "all");
        setSubjects(subjectData);
        setTeachers(teacherData);
        setScheduleTemplates(templateData);
      } catch (error) {
        if (!isActive) return;
        setSelectedClassId((now) => now ?? "all");
        toast({
          title: "Kelas dan guru belum bisa dimuat",
          description:
            error instanceof Error ? error.message : "Terjadi kesalahan",
        });
      } finally {
        if (isActive) setIsLookupLoading(false);
      }
    };
    loadLookups();
    return () => {
      isActive = false;
    };
  }, [isAdmin, toast]);

  useEffect(() => {
    if (!isCreateOpen) return;
    if (editing) {
      const lessons = scheduleTemplates.filter((slot) => !slot.isBreak);
      const start = lessons.find((slot) => slot.startTime === editing.startTime);
      const end = lessons.find((slot) => slot.endTime === editing.endTime);
      setFormData({
        classId: editing.classId,
        subjectId: editing.subjectId,
        teacherId: editing.teacherId ?? "none",
        dayOfWeek: editing.dayOfWeek as DayOfWeek,
        startTemplateId: start?.id ?? "",
        endTemplateId: end && end.id !== start?.id ? end.id : "",
        startTime: editing.startTime,
        endTime: editing.endTime,
        room: editing.room,
      });
      return;
    }
    setFormData(
      createEmptyScheduleForm(
        selectedClassId !== "all" ? selectedClassId : undefined,
      ),
    );
  }, [isCreateOpen, editing, scheduleTemplates, selectedClassId]);

  useEffect(() => {
    if (!isCreateOpen || !formData.classId) {
      setValidationSchedules([]);
      return;
    }
    if (selectedClassId === "all" || formData.classId === selectedClassId) {
      setValidationSchedules(schedules);
      return;
    }
    let isActive = true;
    const loadValidationSchedules = async () => {
      try {
        const data = await listSchedules({ classId: formData.classId });
        if (!isActive) return;
        setValidationSchedules(data);
      } catch {
        if (!isActive) return;
        setValidationSchedules([]);
      }
    };
    loadValidationSchedules();
    return () => {
      isActive = false;
    };
  }, [isCreateOpen, formData.classId, schedules, selectedClassId]);

  const conflicts = useMemo(() => {
    if (
      !formData.classId ||
      !formData.dayOfWeek ||
      !formData.startTime ||
      !formData.endTime
    ) {
      return [];
    }
    return validationSchedules.filter(
      (schedule) =>
        schedule.id !== editing?.id &&
        schedule.classId === formData.classId &&
        schedule.dayOfWeek === formData.dayOfWeek &&
        hasTimeOverlap(
          formData.startTime,
          formData.endTime,
          schedule.startTime,
          schedule.endTime,
        ),
    );
  }, [
    formData.classId,
    formData.dayOfWeek,
    formData.startTime,
    formData.endTime,
    validationSchedules,
    editing,
  ]);

  const sessionsNeedingSubstitute = useMemo(() => {
    if (!todaySessions.length) return [];
    const absenceByTeacher = new Map<
      string,
      { allDay: boolean; sessionIds: Set<string> }
    >();
    todayTeacherAttendance.forEach((item) => {
      if (item.status !== "SICK" && item.status !== "PERMIT") return;
      const entry = absenceByTeacher.get(item.teacherId) ?? {
        allDay: false,
        sessionIds: new Set<string>(),
      };
      if (item.isAllDay) {
        entry.allDay = true;
      }
      if (item.sessionId) {
        entry.sessionIds.add(item.sessionId);
      }
      absenceByTeacher.set(item.teacherId, entry);
    });

    return todaySessions.filter((session) => {
      if (!session.teacherId) return false;
      // Guru yang izin membuka pelajarannya sendiri, itu belum berarti ada pengganti.
      if (
        session.takenByTeacherId &&
        session.takenByTeacherId !== session.teacherId
      ) {
        return false;
      }
      const absence = absenceByTeacher.get(session.teacherId);
      if (!absence) return false;
      return absence.allDay || absence.sessionIds.has(session.id);
    });
  }, [todaySessions, todayTeacherAttendance]);

  const today = getDayOfWeek(new Date());
  const { data: lessonsToday = [] } = useQuery({
    queryKey: ["schedules-of-day", today],
    queryFn: () => (today ? listSchedules({ dayOfWeek: today }) : []),
    enabled: isAdmin && sessionsNeedingSubstitute.length > 0,
  });
  /** Kenapa guru ini tidak bisa menggantikan, atau kosong kalau bisa. */
  const whyNotFree = (teacherId: string, session: AttendanceSessionSummary) => {
    const away = todayTeacherAttendance.some(
      (item) =>
        item.teacherId === teacherId &&
        item.isAllDay &&
        (item.status === "SICK" || item.status === "PERMIT"),
    );
    if (away) return "tidak masuk";
    const overlaps = (item: { startTime: string; endTime: string }) =>
      Boolean(item.startTime && session.startTime) &&
      hasTimeOverlap(
        item.startTime,
        item.endTime,
        session.startTime,
        session.endTime,
      );
    const busy =
      lessonsToday.find(
        (lesson) => lesson.teacherId === teacherId && overlaps(lesson),
      ) ??
      todaySessions.find(
        (item) =>
          item.id !== session.id &&
          item.takenByTeacherId === teacherId &&
          overlaps(item),
      );
    return busy ? `mengajar ${busy.className}` : "";
  };

  const handleAssignSubstitute = async (sessionId: string) => {
    const teacherId = assignMap[sessionId];
    if (!teacherId) return;
    const session = todaySessions.find((item) => item.id === sessionId);
    if (!session) return;
    try {
      setIsAssigningSubstitute(true);
      await updateAttendanceSession(sessionId, {
        takenByTeacherId: teacherId,
      });
      await createTeacherAttendance({
        teacherId,
        sessionId,
        date: session.date,
        status: "PRESENT",
        isAllDay: false,
      });
      setTodaySessions((prev) =>
        prev.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                takenByTeacherId: teacherId,
                takenByTeacherName:
                  teachers.find((t) => t.id === teacherId)?.name ?? "",
              }
            : item,
        ),
      );
      setAssignMap((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      toast({ title: "Guru pengganti ditetapkan" });
    } catch (error) {
      toast({
        title: "Guru pengganti belum tersimpan",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsAssigningSubstitute(false);
    }
  };

  const hasConflict = conflicts.length > 0;

  const handleCreateSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.classId || !formData.subjectId || !formData.dayOfWeek) {
      toast({
        title: "Lengkapi data",
        description: "Kelas, mata pelajaran, dan hari wajib diisi.",
        variant: "destructive",
      });
      return;
    }
    if (!formData.startTime || !formData.endTime) {
      toast({
        title: "Lengkapi jam pelajaran",
        description: "Pilih jam pelajaran dari pengaturan terlebih dahulu.",
        variant: "destructive",
      });
      return;
    }
    if (formData.endTemplateId) {
      const startIndex = lessonTemplates.findIndex(
        (slot) => slot.id === formData.startTemplateId,
      );
      const endIndex = lessonTemplates.findIndex(
        (slot) => slot.id === formData.endTemplateId,
      );
      if (startIndex !== -1 && endIndex !== -1 && endIndex < startIndex) {
        toast({
          title: "Jam pelajaran tidak valid",
          description: "Jam selesai tidak boleh lebih awal dari jam mulai.",
          variant: "destructive",
        });
        return;
      }
    }

    const payload = {
      classId: formData.classId,
      subjectId: formData.subjectId,
      teacherId: formData.teacherId === "none" ? null : formData.teacherId,
      dayOfWeek: formData.dayOfWeek,
      startTime: formData.startTime,
      endTime: formData.endTime,
      room: formData.room.trim() || null,
    };

    try {
      setIsSaving(true);
      if (editing) await updateSchedule(editing.id, payload);
      else await createSchedule(payload);
      toast({ title: editing ? "Jadwal diperbarui" : "Jadwal ditambahkan" });
      setIsCreateOpen(false);
      // Pelajaran kelas lain tetap kelihatan setelah disimpan.
      if (selectedClassId !== "all" && payload.classId !== selectedClassId) {
        setSelectedClassId(payload.classId);
      } else {
        await loadSchedules();
      }
    } catch (error) {
      toast({
        title: "Jadwal belum tersimpan",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const openLessonForm = (lesson: ScheduleSummary | null) => {
    setEditing(lesson);
    setIsSheetOpen(false);
    setIsCreateOpen(true);
  };

  const handleDeleteLesson = async (lesson: ScheduleSummary) => {
    try {
      await deleteSchedule(lesson.id);
      toast({ title: "Jadwal dihapus" });
      await loadSchedules();
    } catch (error) {
      toast({
        title: "Jadwal belum terhapus",
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  };

  const monday = startOfWeek(weekOf, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: monday, end: addDays(monday, 5) });
  const isThisWeek = isSameWeek(weekOf, currentWeek(), { weekStartsOn: 1 });

  const { data: events = [] } = useQuery({
    queryKey: ["schedule-events", format(monday, "yyyy-MM-dd")],
    queryFn: () =>
      listEvents({
        dateFrom: format(addDays(monday, -1), "yyyy-MM-dd"),
        dateTo: format(addDays(monday, 6), "yyyy-MM-dd"),
      }),
  });
  const { data: years = [] } = useQuery({
    queryKey: ["academic-years"],
    queryFn: listAcademicYears,
  });
  const semesterNote =
    outsideSemester(monday, years) && outsideSemester(addDays(monday, 5), years);
  const visible =
    viewed.classId === undefined
      ? schedules
      : schedules.filter((lesson) => lesson.classId === viewed.classId);
  /** Di hari libur jadwalnya hanya tampil untuk admin, yang menyusunnya. */
  const lessonsOn = (day: Date) =>
    !isAdmin && holidayOn(day, events)
      ? []
      : getSchedulesForDate(day, visible);

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setIsSheetOpen(true);
  };

  const selectedSchedules = selectedDate
    ? lessonsOn(selectedDate)
    : [];
  const oneClass = new Set(visible.map((item) => item.classId)).size <= 1;

  const teachesSubject = (teacherId: string, subjectId: string) =>
    Boolean(
      subjects
        .find((subject) => subject.id === subjectId)
        ?.teachers.some((teacher) => teacher.id === teacherId),
    );

  const week = {
    days,
    lessonsOn,
    holidayOn: (day: Date) => holidayOn(day, events)?.title,
    byClass: role === ROLES.TEACHER,
    isLoading,
  };

  const nextTask = (lesson: ScheduleSummary, day: Date) => {
    const [task] = tasksFor(lesson, day, assignments).sort(
      (a, b) => a.dueDate.getTime() - b.dueDate.getTime(),
    );
    return (
      task &&
      `Tugas ${format(task.dueDate, "d MMMM", { locale: id })}: ${task.title}`
    );
  };

  const lessonMenu = (lesson: ScheduleSummary) => (
    <RowMenu
      about={`${lesson.subjectName} ${lesson.className}`}
      actions={[
        { label: "Ubah", onSelect: () => openLessonForm(lesson) },
        {
          label: "Hapus",
          danger: true,
          warning:
            "Pelajaran ini hilang dari semua pekan. Absensi yang sudah tercatat tetap ada.",
          onSelect: () => handleDeleteLesson(lesson),
        },
      ]}
    />
  );

  return (
    <div className="space-y-6">
      <PageHead
        title="Jadwal"
        facts={viewed.hasNoChildren ? [NO_CHILDREN] : [
          `${format(monday, isSameMonth(monday, addDays(monday, 5)) ? "d" : "d MMMM", { locale: id })} sampai ${format(addDays(monday, 5), "d MMMM yyyy", { locale: id })}`,
          `${days.reduce((sum, day) => sum + lessonsOn(day).length, 0)} pelajaran`,
        ]}
        isLoading={isLoading}
      >
        <div className="steps">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setWeekOf(addDays(weekOf, -7))}
            aria-label="Pekan sebelumnya"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          {!isThisWeek && (
            <Button
              variant="outline"
              onClick={() => {
                setWeekOf(currentWeek());
                setDayIndex(currentWeek().getDay() - 1);
              }}
            >
              Pekan ini
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setWeekOf(addDays(weekOf, 7))}
            aria-label="Pekan berikutnya"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <ChildPicker {...viewed} />
        {isAdmin && (
          <>
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger
                className="w-full sm:w-[220px]"
                aria-label="Filter kelas"
              >
                <SelectValue placeholder="Filter kelas…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
                {classes.length === 0 && (
                  <SelectItem value="none" disabled>
                    {isLookupLoading ? "Memuat kelas…" : "Belum ada kelas"}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            <Button
              onClick={() => openLessonForm(null)}
              disabled={
                isLookupLoading ||
                classes.length === 0 ||
                subjects.length === 0 ||
                lessonTemplates.length === 0
              }
            >
              <Plus className="h-4 w-4 mr-2" />
              Tambah jadwal
            </Button>
          </>
        )}
      </PageHead>

      {isAdmin && sessionsNeedingSubstitute.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              Butuh guru pengganti hari ini
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sessionsNeedingSubstitute.map((session) => (
                <div
                  key={session.id}
                  className="flex flex-col md:flex-row md:items-center gap-3 p-3 rounded-lg border"
                >
                  <div className="flex-1">
                    <div className="font-medium">
                      {session.className}, {session.subjectName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Seharusnya {session.teacherName || "belum ada guru"},{" "}
                      {session.startTime && session.endTime
                        ? `${session.startTime} - ${session.endTime}`
                        : "Waktu belum diisi"}
                    </div>
                  </div>
                  <div className="flex flex-col md:flex-row gap-2">
                    <Select
                      value={assignMap[session.id] ?? ""}
                      onValueChange={(value) =>
                        setAssignMap((prev) => ({
                          ...prev,
                          [session.id]: value,
                        }))
                      }
                    >
                      <SelectTrigger
                        className="w-full md:w-[220px]"
                        aria-label={`Pilih guru pengganti untuk ${session.className} ${session.subjectName}`}
                      >
                        <SelectValue placeholder="Pilih guru pengganti…" />
                      </SelectTrigger>
                      <SelectContent>
                        {teachers
                          .filter((teacher) => teacher.id !== session.teacherId)
                          .map((teacher) => ({
                            ...teacher,
                            reason: whyNotFree(teacher.id, session),
                          }))
                          .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)))
                          .map((teacher) => (
                            <SelectItem
                              key={teacher.id}
                              value={teacher.id}
                              disabled={Boolean(teacher.reason)}
                            >
                              {teacher.name}
                              {teacher.reason && `, ${teacher.reason}`}
                            </SelectItem>
                          ))}
                        {teachers.length === 0 && (
                          <SelectItem value="none" disabled>
                            Belum ada guru
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={() => handleAssignSubstitute(session.id)}
                      disabled={isAssigningSubstitute || !assignMap[session.id]}
                    >
                      Tetapkan
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {semesterNote && <p>{semesterNote}</p>}

      <WeekTable
        {...week}
        withClass={!oneClass}
        onOpen={handleDateClick}
      />
      <WeekStrip
        {...week}
        chosen={dayIndex}
        onChoose={setDayIndex}
        note={isAdmin ? undefined : nextTask}
        menu={isAdmin ? lessonMenu : undefined}
      />

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {shownEditing ? "Ubah jadwal" : "Tambah jadwal"}
            </DialogTitle>
            <DialogDescription>
              {shownEditing
                ? "Berlaku untuk pelajaran berikutnya. Absensi yang sudah tercatat tidak berubah."
                : "Pelajaran ini berulang setiap pekan."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSchedule} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="schedule-class">Kelas</Label>
                <Select
                  value={formData.classId}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, classId: value }))
                  }
                >
                  <SelectTrigger id="schedule-class" aria-label="Pilih kelas">
                    <SelectValue placeholder="Pilih kelas…" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                    {classes.length === 0 && (
                      <SelectItem value="none" disabled>
                        {isLookupLoading ? "Memuat kelas…" : "Belum ada kelas"}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="schedule-subject">Mata pelajaran</Label>
                <Select
                  value={formData.subjectId}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      subjectId: value,
                      // Guru dari mapel sebelumnya tidak ikut terbawa.
                      teacherId: teachesSubject(prev.teacherId, value)
                        ? prev.teacherId
                        : "none",
                    }))
                  }
                >
                  <SelectTrigger
                    id="schedule-subject"
                    aria-label="Pilih mata pelajaran"
                  >
                    <SelectValue placeholder="Pilih mata pelajaran…" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name}
                      </SelectItem>
                    ))}
                    {subjects.length === 0 && (
                      <SelectItem value="none" disabled>
                        {isLookupLoading
                          ? "Memuat mata pelajaran…"
                          : "Belum ada mata pelajaran"}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="schedule-teacher">Guru (boleh kosong)</Label>
                <Select
                  value={formData.teacherId}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, teacherId: value }))
                  }
                >
                  <SelectTrigger id="schedule-teacher" aria-label="Pilih guru">
                    <SelectValue placeholder="Pilih guru…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Belum ditentukan</SelectItem>
                    {/* Pengampu mapelnya paling atas. */}
                    {[...teachers]
                      .sort(
                        (a, b) =>
                          Number(teachesSubject(b.id, formData.subjectId)) -
                          Number(teachesSubject(a.id, formData.subjectId)),
                      )
                      .map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </SelectItem>
                    ))}
                    {teachers.length === 0 && (
                      <SelectItem value="none-empty" disabled>
                        {isLookupLoading ? "Memuat guru…" : "Belum ada guru"}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="schedule-day">Hari</Label>
                <Select
                  value={formData.dayOfWeek}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      dayOfWeek: value as DayOfWeek,
                    }))
                  }
                >
                  <SelectTrigger id="schedule-day" aria-label="Pilih hari">
                    <SelectValue placeholder="Pilih hari…" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DAYS_OF_WEEK).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="schedule-template">Jam pelajaran</Label>
              <Select
                value={formData.startTemplateId}
                onValueChange={(value) => {
                  const selected = lessonTemplates.find(
                    (slot) => slot.id === value,
                  );
                  setFormData((prev) => {
                    const nextStartTime = selected?.startTime ?? "";
                    const nextStartEndTime = selected?.endTime ?? "";
                    const startIndex = lessonTemplates.findIndex(
                      (slot) => slot.id === value,
                    );
                    const endIndex = lessonTemplates.findIndex(
                      (slot) => slot.id === prev.endTemplateId,
                    );
                    const isEndValid =
                      prev.endTemplateId &&
                      startIndex !== -1 &&
                      endIndex !== -1 &&
                      endIndex >= startIndex;
                    return {
                      ...prev,
                      startTemplateId: value,
                      startTime: nextStartTime,
                      endTemplateId: isEndValid ? prev.endTemplateId : "",
                      endTime: isEndValid ? prev.endTime : nextStartEndTime,
                    };
                  });
                }}
              >
                <SelectTrigger
                  id="schedule-template"
                  aria-label="Pilih jam mulai"
                >
                  <SelectValue
                    placeholder={
                      formData.startTime
                        ? `${formData.startTime} sampai ${formData.endTime}`
                        : "Pilih jam pelajaran…"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {lessonTemplates.map((slot) => (
                    <SelectItem key={slot.id} value={slot.id}>
                      <div className="flex items-center justify-between gap-2">
                        <span>{slot.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {slot.startTime} - {slot.endTime}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                  {lessonTemplates.length === 0 && (
                    <SelectItem value="none" disabled>
                      {isLookupLoading
                        ? "Memuat jam pelajaran…"
                        : "Belum ada jam pelajaran"}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="schedule-template-secondary">
                Sampai jam (boleh kosong)
              </Label>
              <Select
                value={formData.endTemplateId}
                onValueChange={(value) => {
                  if (value === "none") {
                    setFormData((prev) => ({
                      ...prev,
                      endTemplateId: "",
                      endTime: prev.startTemplateId
                        ? (lessonTemplates.find(
                            (slot) => slot.id === prev.startTemplateId,
                          )?.endTime ?? "")
                        : "",
                    }));
                    return;
                  }
                  const selected = lessonTemplates.find(
                    (slot) => slot.id === value,
                  );
                  setFormData((prev) => ({
                    ...prev,
                    endTemplateId: value,
                    endTime: selected?.endTime ?? prev.endTime,
                  }));
                }}
              >
                <SelectTrigger
                  id="schedule-template-secondary"
                  aria-label="Pilih jam selesai"
                >
                  <SelectValue placeholder="Pilih jam selesai (opsional)…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Satu jam pelajaran saja</SelectItem>
                  {lessonTemplates
                    .filter((slot) => slot.startTime > formData.startTime)
                    .map((slot) => (
                    <SelectItem key={slot.id} value={slot.id}>
                      <div className="flex items-center justify-between gap-2">
                        <span>{slot.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {slot.startTime} - {slot.endTime}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                  {lessonTemplates.length === 0 && (
                    <SelectItem value="none-empty" disabled>
                      {isLookupLoading
                        ? "Memuat jam pelajaran…"
                        : "Belum ada jam pelajaran"}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="schedule-room">Ruangan (boleh kosong)</Label>
              <Input
                id="schedule-room"
                name="room"
                value={formData.room}
                onChange={(event) =>
                  setFormData((prev) => ({
                    ...prev,
                    room: event.target.value,
                  }))
                }
                autoComplete="off"
                placeholder="Ruang 201"
              />
            </div>

            {hasConflict && (
              <p role="alert" className="text-destructive">
                Kelas ini sudah ada pelajaran {conflicts[0].subjectName},{" "}
                {conflicts[0].startTime} sampai {conflicts[0].endTime}.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSaving || hasConflict}>
                Simpan
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Schedule Detail Sheet */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="w-full sm:max-w-md">
          <SheetHeader className="pb-4 border-b">
            <SheetTitle className="text-xl">
              {selectedDate && (
                <>
                  <span className="text-primary">
                    {format(selectedDate, "EEEE", { locale: id })}
                  </span>
                  <span className="text-muted-foreground font-normal ml-2">
                    {format(selectedDate, "d MMMM yyyy", { locale: id })}
                  </span>
                </>
              )}
            </SheetTitle>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-120px)] pr-4">
            {selectedSchedules.map((lesson) => (
              <article key={lesson.id} className="border-b py-4 last:border-0">
                <div className="flex items-center gap-3">
                  {role === ROLES.TEACHER ? (
                    <ClassMark name={lesson.className} />
                  ) : (
                    <SubjectMark name={lesson.subjectName} />
                  )}
                  <h3 className="flex-1 text-lg font-semibold">
                    {lesson.subjectName}
                  </h3>
                  {isAdmin && lessonMenu(lesson)}
                </div>
                <p className="mt-2 text-muted-foreground">
                  {[
                    `${lesson.startTime.replace(":", ".")} sampai ${lesson.endTime.replace(":", ".")}`,
                    lesson.className,
                    lesson.room,
                    lesson.teacherName,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {selectedDate &&
                  tasksFor(lesson, selectedDate, assignments).map((task) => (
                    <p key={task.id} className="mt-2">
                      <b className="font-semibold">{task.title}</b>
                      <br />
                      <span className="text-muted-foreground">
                        Dikumpulkan paling lambat{" "}
                        {format(task.dueDate, "d MMMM", { locale: id })}
                      </span>
                    </p>
                  ))}
              </article>
            ))}
            {selectedSchedules.length === 0 && (
              <p className="py-10 text-center text-muted-foreground">
                Tidak ada pelajaran di hari ini.
              </p>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {isLoading && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Memuat jadwal…
        </p>
      )}
    </div>
  );
}
