"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ROLES, ATTENDANCE_STATUS, AttendanceStatus } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceMonth } from "@/components/dash/AttendanceMonth";
import { List, Row } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  XCircle,
  Users,
  Check,
  X,
  Thermometer,
  FileText,
  Calendar,
} from "lucide-react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { id } from "date-fns/locale";
import {
  createAttendanceSession,
  createTeacherAttendance,
  listAttendanceRecords,
  listAttendanceSessions,
  listTeacherAttendance,
  updateAttendanceSession,
  upsertAttendanceRecords,
} from "@/lib/handlers/attendance";
import { listSchedules } from "@/lib/handlers/schedules";
import { listClassStudents } from "@/lib/handlers/classes";
import {
  listParentChildren,
  listStudents,
  listTeachers,
} from "@/lib/handlers/users";
import {
  AttendanceRecordSummary,
  AttendanceSessionSummary,
  TeacherAttendanceSummary,
  UserSummary,
} from "@/lib/schemas";
import { Input } from "../ui/input";
import { Role } from "@prisma/client";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

const statusConfig: Record<
  AttendanceStatus,
  { icon: typeof CheckCircle2; color: string; bgColor: string }
> = {
  PRESENT: {
    icon: CheckCircle2,
    color: "text-success",
    bgColor: "bg-success/10",
  },
  ABSENT: {
    icon: XCircle,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
  },
  SICK: { icon: Thermometer, color: "text-warning", bgColor: "bg-warning/10" },
  PERMIT: { icon: FileText, color: "text-info", bgColor: "bg-info/10" },
};

export default function Attendance() {
  const { role, userId } = useRoleContext();
  if (role === ROLES.TEACHER) {
    return <TeacherAttendanceView />;
  }

  if (role === ROLES.ADMIN) {
    return <AdminAttendanceView />;
  }

  if (role === ROLES.PARENT) {
    return (
      <StudentAttendanceView
        title="Kehadiran Anak"
        allowStudentSelect
        role={role}
        userId={userId}
      />
    );
  }

  return (
    <StudentAttendanceView
      title="Kehadiran Saya"
      allowStudentSelect={false}
      role={role}
      userId={userId}
    />
  );
}

function TeacherAttendanceView() {
  const { userId } = useRoleContext();
  const [sessions, setSessions] = useState<AttendanceSessionSummary[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [students, setStudents] = useState<
    Array<{ id: string; name: string; status: AttendanceStatus | "" }>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const seedingRef = useRef(false);
  const [highlightIds, setHighlightIds] = useState<Set<string>>(new Set());
  const highlightTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [showMissingAlert, setShowMissingAlert] = useState(false);
  const missingAlertTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [absentOpen, setAbsentOpen] = useState(false);
  const [absentType, setAbsentType] = useState<AttendanceStatus>("SICK");
  const [absentNote, setAbsentNote] = useState("");
  const [absentAllDay, setAbsentAllDay] = useState(false);
  const [isAssigningSubstitute, setIsAssigningSubstitute] = useState(false);

  const [selectedDate, setSelectedDate] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );
  const selectedDayKey = useMemo(() => {
    const date = new Date(`${selectedDate}T00:00:00`);
    const keys = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
    return keys[date.getDay()];
  }, [selectedDate]);

  useEffect(() => {
    const loadSessions = async () => {
      setIsLoading(true);
      try {
        const data = await listAttendanceSessions({
          date: selectedDate,
          teacherId: userId ?? undefined,
        });
        if (data.length === 0 && userId && !seedingRef.current) {
          seedingRef.current = true;
          try {
            const schedules = await listSchedules({
              teacherId: userId,
              dayOfWeek: selectedDayKey,
            });
            if (schedules.length) {
              await Promise.all(
                schedules.map((schedule) =>
                  createAttendanceSession({
                    date: selectedDate,
                    classId: schedule.classId,
                    subjectId: schedule.subjectId,
                    teacherId: schedule.teacherId ?? userId,
                    scheduleId: schedule.id,
                    startTime: schedule.startTime ?? undefined,
                    endTime: schedule.endTime ?? undefined,
                  }),
                ),
              );
            }
            const refreshed = await listAttendanceSessions({
              date: selectedDate,
              teacherId: userId,
            });
            setSessions(refreshed);
            if (refreshed.length > 0) {
              const nextId =
                selectedSessionId &&
                refreshed.some((s) => s.id === selectedSessionId)
                  ? selectedSessionId
                  : refreshed[0].id;
              setSelectedSessionId(nextId);
            } else {
              setSelectedSessionId("");
            }
          } finally {
            seedingRef.current = false;
          }
          return;
        }
        setSessions(data);
        if (data.length > 0) {
          const nextId =
            selectedSessionId && data.some((s) => s.id === selectedSessionId)
              ? selectedSessionId
              : data[0].id;
          setSelectedSessionId(nextId);
        } else {
          setSelectedSessionId("");
        }
      } finally {
        setIsLoading(false);
      }
    };
    loadSessions();
  }, [selectedDate, userId, selectedDayKey, selectedSessionId]);

  useEffect(() => {
    const loadTeacherAttendance = async () => {
      if (!userId) {
        setSessionStarted(false);
        return;
      }
      const data = await listTeacherAttendance({
        teacherId: userId,
        dateFrom: selectedDate,
        dateTo: selectedDate,
      });
      if (!selectedSessionId) {
        setSessionStarted(false);
        return;
      }
      const hasAllDayAbsent = data.some(
        (item) =>
          item.isAllDay && (item.status === "SICK" || item.status === "PERMIT"),
      );
      const started = data.some((item) => item.sessionId === selectedSessionId);
      const session = sessions.find((item) => item.id === selectedSessionId);
      const takenByOther =
        session?.takenByTeacherId && session.takenByTeacherId !== userId;
      setSessionStarted(started && !hasAllDayAbsent && !takenByOther);
    };
    loadTeacherAttendance();
  }, [userId, selectedDate, selectedSessionId, sessions]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
      if (missingAlertTimerRef.current) {
        clearTimeout(missingAlertTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const loadStudents = async () => {
      if (!selectedSessionId) {
        setStudents([]);
        return;
      }
      const session = sessions.find((item) => item.id === selectedSessionId);
      if (!session) return;

      setIsLoading(true);
      try {
        const [classStudents, records] = await Promise.all([
          listClassStudents(session.classId),
          listAttendanceRecords({
            dateFrom: selectedDate,
            dateTo: selectedDate,
            subjectId: session.subjectId,
          }),
        ]);
        const recordMap = new Map(
          records
            .filter((record) => record.sessionId === session.id)
            .map((record) => [
              record.studentId,
              record.status as AttendanceStatus,
            ]),
        );
        const rows: Array<{
          id: string;
          name: string;
          status: AttendanceStatus | "";
        }> = classStudents.map((student) => ({
          id: student.id,
          name: student.name,
          status: recordMap.get(student.id) ?? "",
        }));
        setStudents(rows);
      } finally {
        setIsLoading(false);
      }
    };

    loadStudents();
  }, [selectedSessionId, sessions, selectedDate]);

  const handleStatusChange = (
    studentId: string,
    newStatus: AttendanceStatus,
  ) => {
    setStudents((prev) =>
      prev.map((student) =>
        student.id === studentId ? { ...student, status: newStatus } : student,
      ),
    );
    setHighlightIds((prev) => {
      if (!prev.has(studentId)) return prev;
      const next = new Set(prev);
      next.delete(studentId);
      return next;
    });
    setShowMissingAlert(false);
  };

  const handleBulkAction = (status: AttendanceStatus) => {
    setStudents((prev) => prev.map((student) => ({ ...student, status })));
    setHighlightIds(new Set());
    setShowMissingAlert(false);
  };

  const handleSaveAttendance = async () => {
    if (!selectedSessionId) return;
    if (!sessionStarted) return;
    const missing = students
      .filter((student) => !student.status)
      .map((student) => student.id);
    if (missing.length > 0) {
      const next = new Set(missing);
      setHighlightIds(next);
      setShowMissingAlert(true);
      if (missingAlertTimerRef.current) {
        clearTimeout(missingAlertTimerRef.current);
      }
      missingAlertTimerRef.current = setTimeout(() => {
        setShowMissingAlert(false);
      }, 4000);
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = setTimeout(() => {
        setHighlightIds(new Set());
      }, 4000);
      return;
    }
    setShowMissingAlert(false);
    await upsertAttendanceRecords(
      selectedSessionId,
      students.map((student) => ({
        studentId: student.id,
        status: student.status,
      })),
    );
  };

  const handleStartSession = async () => {
    if (!userId || !selectedSessionId) return;
    const session = sessions.find((item) => item.id === selectedSessionId);
    if (!session) return;
    const isOriginalTeacher = session.teacherId === userId;
    const alreadyTakenByOther =
      session.takenByTeacherId && session.takenByTeacherId !== userId;
    if (alreadyTakenByOther) return;

    if (!isOriginalTeacher && !session.takenByTeacherId) {
      const confirmed = window.confirm(
        "Pelajaran ini dijadwalkan untuk guru lain. Ambil sebagai guru pengganti?",
      );
      if (!confirmed) return;
    }

    try {
      setIsAssigningSubstitute(true);
      if (!session.takenByTeacherId || session.takenByTeacherId !== userId) {
        await updateAttendanceSession(session.id, {
          takenByTeacherId: userId,
        });
      }
      await createTeacherAttendance({
        teacherId: userId,
        sessionId: selectedSessionId,
        date: selectedDate,
        status: "PRESENT",
        isAllDay: false,
      });
      setSessionStarted(true);
    } finally {
      setIsAssigningSubstitute(false);
    }
  };

  const handleSubmitAbsent = async () => {
    if (!userId) return;
    await createTeacherAttendance({
      teacherId: userId,
      sessionId: absentAllDay ? undefined : selectedSessionId,
      date: selectedDate,
      status: absentType,
      note: absentNote.trim() || undefined,
      isAllDay: absentAllDay,
    });
    setSessionStarted(false);
    setAbsentOpen(false);
    setAbsentNote("");
    setAbsentType("SICK");
    setAbsentAllDay(false);
  };

  const counts = useMemo(() => {
    return {
      PRESENT: students.filter((s) => s.status === "PRESENT").length,
      ABSENT: students.filter((s) => s.status === "ABSENT").length,
      SICK: students.filter((s) => s.status === "SICK").length,
      PERMIT: students.filter((s) => s.status === "PERMIT").length,
    };
  }, [students]);

  return (
    <div className="space-y-6">
      <PageHead
        title="Absensi kelas"
        facts={[
          `${sessions.length} pelajaran`,
          `${students.length} siswa di kelas yang dipilih`,
        ]}
      />

      {/* Session Picker */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="w-full md:w-[200px]">
              <Label htmlFor="attendance-date">Tanggal</Label>
              <Input
                id="attendance-date"
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="mt-2"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="attendance-session">Pelajaran</Label>
              <Select
                value={selectedSessionId}
                onValueChange={setSelectedSessionId}
              >
                <SelectTrigger id="attendance-session" className="w-full mt-2">
                  <SelectValue
                    placeholder={
                      isLoading ? "Memuat sesi…" : "Pilih sesi pelajaran…"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {sessions.map((session) => (
                    <SelectItem key={session.id} value={session.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{session.className}</span>
                        <span className="text-muted-foreground">•</span>
                        <span>{session.subjectName}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-sm text-muted-foreground">
                          {session.startTime && session.endTime
                            ? `${session.startTime} - ${session.endTime}`
                            : "Waktu belum diisi"}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                  {sessions.length === 0 && (
                    <SelectItem value="none" disabled>
                      Tidak ada sesi untuk tanggal ini
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          {selectedSessionId && (
            <div className="mt-4 flex flex-wrap gap-2">
              {sessions
                .filter((item) => item.id === selectedSessionId)
                .map((session) => {
                  const isTakenByOther =
                    session.takenByTeacherId &&
                    session.takenByTeacherId !== userId;
                  return (
                    <div key={session.id} className="flex flex-wrap gap-2">
                      {isTakenByOther && (
                        <p className="self-center text-muted-foreground">
                          Diambil {session.takenByTeacherName || "guru lain"}
                        </p>
                      )}
                      <Button
                        onClick={handleStartSession}
                        disabled={
                          sessionStarted ||
                          isTakenByOther ||
                          isAssigningSubstitute
                        }
                        variant={sessionStarted ? "secondary" : "default"}
                      >
                        {sessionStarted
                          ? "Pelajaran sudah dimulai"
                          : isAssigningSubstitute
                            ? "Memulai..."
                            : "Mulai pelajaran"}
                      </Button>
                    </div>
                  );
                })}
              <Button
                variant="outline"
                onClick={() => setAbsentOpen((prev) => !prev)}
              >
                Saya tidak hadir
              </Button>
            </div>
          )}
          {absentOpen && (
            <div className="mt-4 rounded-2xl border bg-background/60 p-4 space-y-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={absentType}
                  onValueChange={(value) =>
                    setAbsentType(value as AttendanceStatus)
                  }
                >
                  <SelectTrigger aria-label="Pilih status ketidakhadiran">
                    <SelectValue placeholder="Pilih status…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SICK">Sakit</SelectItem>
                    <SelectItem value="PERMIT">Izin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Alasan</Label>
                <Textarea
                  name="absent_note"
                  value={absentNote}
                  onChange={(event) => setAbsentNote(event.target.value)}
                  rows={3}
                  placeholder="Tulis alasan ketidakhadiran…"
                />
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={absentAllDay}
                  onCheckedChange={(checked) =>
                    setAbsentAllDay(Boolean(checked))
                  }
                  id="absent-all-day"
                />
                <Label htmlFor="absent-all-day">
                  Berlaku untuk sepanjang hari
                </Label>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAbsentOpen(false)}>
                  Batal
                </Button>
                <Button onClick={handleSubmitAbsent}>Simpan</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSessionId && sessionStarted && (
        <>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-lg">
                  Hadir {counts.PRESENT} dari {students.length}
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction("PRESENT")}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Semua hadir
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction("ABSENT")}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Semua alpa
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div>
                {students.map((student, index) => (
                  <div
                    key={student.id}
                    className="attendance-row"
                    data-missing={highlightIds.has(student.id) || undefined}
                  >
                    <span>{index + 1}</span>
                    <b>{student.name}</b>
                    <div role="group" aria-label={`Kehadiran ${student.name}`}>
                      {(Object.keys(statusConfig) as AttendanceStatus[]).map(
                        (status) => (
                          <button
                            key={status}
                            type="button"
                            data-status={status}
                            aria-pressed={student.status === status}
                            onClick={() =>
                              handleStatusChange(student.id, status)
                            }
                          >
                            {status === "ABSENT"
                              ? "Alpa"
                              : ATTENDANCE_STATUS[status]}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ))}
                {students.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    Belum ada siswa untuk kelas ini
                  </p>
                )}
              </div>

              <div className="mt-4 pt-4 border-t flex justify-end">
                <div className="relative">
                  {showMissingAlert && (
                    <div className="absolute -top-12 right-0 z-10">
                      <div className="bg-destructive text-destructive-foreground text-xs px-3 py-2 rounded-md shadow-md">
                        Masih ada absensi yang belum diisi
                      </div>
                      <div className="absolute right-4 -bottom-2 h-3 w-3 rotate-45 bg-destructive" />
                    </div>
                  )}
                  <Button onClick={handleSaveAttendance}>
                    <Check className="h-4 w-4 mr-2" />
                    Simpan Absensi
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

type StudentAttendanceViewProps = {
  title: string;
  allowStudentSelect: boolean;
  role: Role;
  userId?: string;
};

function StudentAttendanceView({
  title,
  allowStudentSelect,
  role,
  userId,
}: StudentAttendanceViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [records, setRecords] = useState<AttendanceRecordSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const showNoStudents =
    allowStudentSelect && !isLoading && students.length === 0;

  const monthStart = useMemo(() => startOfMonth(currentMonth), [currentMonth]);
  const monthEnd = useMemo(() => endOfMonth(currentMonth), [currentMonth]);

  useEffect(() => {
    let isActive = true;
    const loadStudents = async () => {
      setIsLoading(true);
      try {
        if (role === ROLES.PARENT) {
          const data = await listParentChildren();
          if (isActive) setStudents(data);
          return;
        }
        if (role === ROLES.STUDENT && !userId) {
          if (isActive) setStudents([]);
          return;
        }
        const data = await listStudents();
        if (isActive) setStudents(data);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    loadStudents();
    return () => {
      isActive = false;
    };
  }, [role, userId]);

  useEffect(() => {
    if (!students.length) {
      setSelectedStudentId("");
      return;
    }
    if (
      !selectedStudentId ||
      !students.some((s) => s.id === selectedStudentId)
    ) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  useEffect(() => {
    const loadRecords = async () => {
      if (!selectedStudentId) {
        setRecords([]);
        return;
      }
      setIsLoading(true);
      try {
        const data = await listAttendanceRecords({
          studentId: selectedStudentId,
          dateFrom: format(monthStart, "yyyy-MM-dd"),
          dateTo: format(monthEnd, "yyyy-MM-dd"),
        });
        setRecords(data);
      } finally {
        setIsLoading(false);
      }
    };
    loadRecords();
  }, [selectedStudentId, monthStart, monthEnd]);

  const stats = useMemo(() => {
    return {
      total: records.length,
      present: records.filter((r) => r.status === "PRESENT").length,
      absent: records.filter((r) => r.status === "ABSENT").length,
      sick: records.filter((r) => r.status === "SICK").length,
      permit: records.filter((r) => r.status === "PERMIT").length,
    };
  }, [records]);

  const attendanceRate = stats.total
    ? Math.round((stats.present / stats.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <PageHead
        title={title}
        facts={[
          `Hadir ${attendanceRate}%`,
          `alpa ${stats.absent}`,
          `sakit ${stats.sick}`,
          `izin ${stats.permit} dari ${records.length} catatan bulan ini`,
        ]}
      >
        {allowStudentSelect && (
          <Select
            value={selectedStudentId}
            onValueChange={setSelectedStudentId}
          >
            <SelectTrigger className="w-full md:w-[300px]">
              <SelectValue placeholder="Pilih siswa..." />
            </SelectTrigger>
            <SelectContent>
              {students.map((student) => (
                <SelectItem key={student.id} value={student.id}>
                  {student.name}
                </SelectItem>
              ))}
              {students.length === 0 && (
                <SelectItem value="none" disabled>
                  Belum ada siswa
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        )}
      </PageHead>

      {showNoStudents && (
        <Card className="border-dashed p-8">
          <div className="text-center text-muted-foreground">
            <Users className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p>Belum ada siswa terdaftar</p>
            <p className="text-sm">
              Tambahkan siswa terlebih dahulu untuk melihat absensi.
            </p>
          </div>
        </Card>
      )}

      <div className="grid items-start gap-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <AttendanceMonth
            month={currentMonth}
            onMonthChange={setCurrentMonth}
            records={records}
          />
        </div>

        {records.some((record) => record.status !== "PRESENT") ? (
          <List>
            {records
              .filter((record) => record.status !== "PRESENT")
              .map((record) => (
                <Row
                  key={record.id}
                  title={record.subjectName}
                  detail={[format(record.date, "EEEE, d MMMM", { locale: id })]}
                >
                  <span className="count">
                    <b>
                      {record.status === "ABSENT"
                        ? "Alpa"
                        : ATTENDANCE_STATUS[record.status as AttendanceStatus]}
                    </b>
                  </span>
                </Row>
              ))}
          </List>
        ) : (
          !isLoading &&
          records.length > 0 && (
            <p className="text-muted-foreground">
              Selalu hadir sepanjang bulan ini.
            </p>
          )
        )}
      </div>
      {isLoading && (
        <p className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-4 py-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          Memuat data absensi...
        </p>
      )}
    </div>
  );
}

function AdminAttendanceView() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [viewType, setViewType] = useState<"students" | "teachers">("students");
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState<string>("");
  const [records, setRecords] = useState<AttendanceRecordSummary[]>([]);
  const [teacherRecords, setTeacherRecords] = useState<
    TeacherAttendanceSummary[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const monthStart = useMemo(() => startOfMonth(currentMonth), [currentMonth]);
  const monthEnd = useMemo(() => endOfMonth(currentMonth), [currentMonth]);

  useEffect(() => {
    let isActive = true;
    const loadPeople = async () => {
      setIsLoading(true);
      try {
        const [studentData, teacherData] = await Promise.all([
          listStudents(),
          listTeachers(),
        ]);
        if (isActive) {
          setStudents(studentData);
          setTeachers(teacherData);
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    loadPeople();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const source = viewType === "students" ? students : teachers;
    if (!source.length) {
      setSelectedPersonId("");
      return;
    }
    if (!selectedPersonId || !source.some((s) => s.id === selectedPersonId)) {
      setSelectedPersonId(source[0].id);
    }
  }, [students, teachers, selectedPersonId, viewType]);

  useEffect(() => {
    const loadRecords = async () => {
      if (!selectedPersonId) {
        setRecords([]);
        setTeacherRecords([]);
        return;
      }
      setIsLoading(true);
      try {
        if (viewType === "students") {
          const data = await listAttendanceRecords({
            studentId: selectedPersonId,
            dateFrom: format(monthStart, "yyyy-MM-dd"),
            dateTo: format(monthEnd, "yyyy-MM-dd"),
          });
          setRecords(data);
          setTeacherRecords([]);
        } else {
          const data = await listTeacherAttendance({
            teacherId: selectedPersonId,
            dateFrom: format(monthStart, "yyyy-MM-dd"),
            dateTo: format(monthEnd, "yyyy-MM-dd"),
          });
          setTeacherRecords(data);
          setRecords([]);
        }
      } finally {
        setIsLoading(false);
      }
    };
    loadRecords();
  }, [selectedPersonId, monthStart, monthEnd, viewType]);

  const shown = viewType === "students" ? records : teacherRecords;

  return (
    <div className="space-y-6">
      <PageHead
        title="Absensi"
        facts={
          shown.length
            ? [
                `${shown.filter((item) => item.status === "PRESENT").length} dari ${shown.length} catatan bulan ini hadir`,
              ]
            : []
        }
        isLoading={isLoading}
      >
        <Select
          value={viewType}
          onValueChange={(value) =>
            setViewType(value as "students" | "teachers")
          }
        >
          <SelectTrigger className="w-full md:w-[200px]">
            <SelectValue placeholder="Tipe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="students">Siswa</SelectItem>
            <SelectItem value="teachers">Guru</SelectItem>
          </SelectContent>
        </Select>
        <Select value={selectedPersonId} onValueChange={setSelectedPersonId}>
          <SelectTrigger className="w-full md:w-[320px]">
            <SelectValue
              placeholder={
                viewType === "students" ? "Pilih siswa..." : "Pilih guru..."
              }
            />
          </SelectTrigger>
          <SelectContent>
            {(viewType === "students" ? students : teachers).map((person) => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
              </SelectItem>
            ))}
            {(viewType === "students" ? students : teachers).length === 0 && (
              <SelectItem value="none" disabled>
                Belum ada data
              </SelectItem>
            )}
          </SelectContent>
        </Select>
      </PageHead>

      <AttendanceMonth
        month={currentMonth}
        onMonthChange={setCurrentMonth}
        records={shown}
      />
    </div>
  );
}
