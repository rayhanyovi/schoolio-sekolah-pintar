"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addDays,
  eachDayOfInterval,
  format,
  isAfter,
  isSameDay,
  isSameWeek,
  isToday,
  startOfWeek,
} from "date-fns";
import { id } from "date-fns/locale";
import { RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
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
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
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
  getUser,
  listParents,
  listStudents,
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

// Get active assignments for a specific subject on/around a date
const getActiveAssignmentsForSubject = (
  subjectName: string,
  date: Date,
  assignments: AssignmentSummary[],
): AssignmentSummary[] => {
  return assignments.filter((assignment) => {
    const subjectMatch =
      assignment.subjectName
        .toLowerCase()
        .includes(subjectName.toLowerCase()) ||
      subjectName.toLowerCase().includes(assignment.subjectName.toLowerCase());

    const isActive =
      assignment.status === "ACTIVE" &&
      (isAfter(assignment.dueDate, date) ||
        isSameDay(assignment.dueDate, date));

    return subjectMatch && isActive;
  });
};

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
  const { role, userId } = useRoleContext();
  const { toast } = useToast();
  const isAdmin = role === ROLES.ADMIN;
  const [weekOf, setWeekOf] = useState(new Date());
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
  const [selectedClassId, setSelectedClassId] = useState("all");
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
  const lessonTemplates = scheduleTemplates.filter((slot) => !slot.isBreak);
  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  const loadSchedules = useCallback(async () => {
    try {
      setIsLoading(true);
      let scheduleData: ScheduleSummary[] = [];
      if (isAdmin) {
        scheduleData = await listSchedules(
          selectedClassId !== "all" ? { classId: selectedClassId } : undefined,
        );
      } else if (role === ROLES.TEACHER && userId) {
        scheduleData = await listSchedules({ teacherId: userId });
      } else if (role === ROLES.STUDENT && userId) {
        const student = await getUser(userId);
        const classId = student.studentProfile?.classId ?? null;
        scheduleData = classId ? await listSchedules({ classId }) : [];
      } else if (role === ROLES.PARENT && userId) {
        const parents = await listParents();
        const parent = parents.find((item) => item.id === userId);
        const childIds =
          parent?.parentLinks?.map((link) => link.studentId) ?? [];
        if (childIds.length) {
          const students = await listStudents();
          const classIds = Array.from(
            new Set(
              students
                .filter((student) => childIds.includes(student.id))
                .map((student) => student.studentProfile?.classId)
                .filter(Boolean) as string[],
            ),
          );
          if (classIds.length) {
            const allSchedules = await listSchedules();
            scheduleData = allSchedules.filter((schedule) =>
              classIds.includes(schedule.classId),
            );
          }
        }
      } else {
        scheduleData = await listSchedules();
      }
      setSchedules(scheduleData);
    } catch (error) {
      toast({
        title: "Gagal memuat jadwal",
        description: getErrorMessage(error),
      });
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, role, selectedClassId, toast, userId]);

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
        // one class reads as a timetable; "Semua Kelas" is still in the list
        const first = classData[0]?.id;
        if (first) setSelectedClassId((now) => (now === "all" ? first : now));
        setSubjects(subjectData);
        setTeachers(teacherData);
        setScheduleTemplates(templateData);
      } catch (error) {
        if (!isActive) return;
        toast({
          title: "Gagal memuat data referensi",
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
      if (session.takenByTeacherId) return false;
      const absence = absenceByTeacher.get(session.teacherId);
      if (!absence) return false;
      return absence.allDay || absence.sessionIds.has(session.id);
    });
  }, [todaySessions, todayTeacherAttendance]);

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
      await loadSchedules();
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
  const isThisWeek = isSameWeek(weekOf, new Date(), { weekStartsOn: 1 });

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setIsSheetOpen(true);
  };

  const selectedSchedules = selectedDate
    ? getSchedulesForDate(selectedDate, schedules)
    : [];
  const oneClass = new Set(schedules.map((item) => item.classId)).size <= 1;

  return (
    <div className="space-y-6">
      <PageHead
        title="Jadwal"
        facts={[
          `${format(monday, "d MMMM", { locale: id })} sampai ${format(addDays(monday, 5), "d MMMM yyyy", { locale: id })}`,
          `${schedules.length} pelajaran`,
        ]}
        isLoading={isLoading}
      >
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setWeekOf(addDays(weekOf, -7))}
            aria-label="Pekan sebelumnya"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            onClick={() => setWeekOf(new Date())}
            disabled={isThisWeek}
          >
            Pekan ini
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setWeekOf(addDays(weekOf, 7))}
            aria-label="Pekan berikutnya"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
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
                        {teachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {teacher.name}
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

      <section className="week-table">
        {days.map((day) => (
          <div key={day.toISOString()} data-today={isToday(day) || undefined}>
            <h2>
              <button type="button" onClick={() => handleDateClick(day)}>
                {format(day, "EEEE", { locale: id })}{" "}
                <span>{format(day, "d MMM", { locale: id })}</span>
              </button>
            </h2>
            {getSchedulesForDate(day, schedules).map((lesson) => (
              <button
                key={lesson.id}
                type="button"
                className="lesson"
                onClick={() => handleDateClick(day)}
              >
                <time>{lesson.startTime.replace(":", ".")}</time>
                <b>{lesson.subjectName}</b>
                <span>
                  {role === ROLES.TEACHER || !oneClass
                    ? lesson.className
                    : lesson.teacherName}
                </span>
              </button>
            ))}
            {!isLoading && getSchedulesForDate(day, schedules).length === 0 && (
              <p>Tidak ada pelajaran</p>
            )}
          </div>
        ))}
      </section>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Ubah jadwal" : "Tambah jadwal"}
            </DialogTitle>
            <DialogDescription>
              {editing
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
                    setFormData((prev) => ({ ...prev, subjectId: value }))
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
                    {teachers.map((teacher) => (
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
                  <SelectValue placeholder="Pilih jam pelajaran…" />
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
                  setFormData((prev) => {
                    const startIndex = lessonTemplates.findIndex(
                      (slot) => slot.id === prev.startTemplateId,
                    );
                    const endIndex = lessonTemplates.findIndex(
                      (slot) => slot.id === value,
                    );
                    if (
                      prev.startTemplateId &&
                      startIndex !== -1 &&
                      endIndex !== -1 &&
                      endIndex < startIndex
                    ) {
                      toast({
                        title: "Jam pelajaran tidak valid",
                        description:
                          "Jam selesai tidak boleh lebih awal dari jam mulai.",
                        variant: "destructive",
                      });
                      return prev;
                    }
                    return {
                      ...prev,
                      endTemplateId: value,
                      endTime: selected?.endTime ?? prev.endTime,
                    };
                  });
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
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-semibold">
                    {lesson.subjectName}
                  </h3>
                  {isAdmin && (
                    <RowMenu
                      about={`${lesson.subjectName} ${lesson.className}`}
                      actions={[
                        {
                          label: "Ubah",
                          onSelect: () => openLessonForm(lesson),
                        },
                        {
                          label: "Hapus",
                          danger: true,
                          warning:
                            "Pelajaran ini hilang dari semua pekan. Absensi yang sudah tercatat tetap ada.",
                          onSelect: () => handleDeleteLesson(lesson),
                        },
                      ]}
                    />
                  )}
                </div>
                <p className="text-muted-foreground">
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
                  getActiveAssignmentsForSubject(
                    lesson.subjectName,
                    selectedDate,
                    assignments.filter((task) =>
                      task.classIds.includes(lesson.classId),
                    ),
                  ).map((task) => (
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
