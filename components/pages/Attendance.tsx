"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ROLES, ATTENDANCE_STATUS, AttendanceStatus } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { AttendanceMonth } from "@/components/dash/AttendanceMonth";
import { List, Row } from "@/components/dash/List";
import { DateMark, STATUS_HUES } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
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
import { listStudents, listTeachers } from "@/lib/handlers/users";
import {
  AttendanceSessionSummary,
  TeacherAttendanceSummary,
} from "@/lib/schemas";
import { Input } from "@/components/ui/input";
import { getDayOff } from "@/lib/handlers/day-off";
import { getErrorMessage } from "@/lib/utils";

import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

const STATUSES: AttendanceStatus[] = ["PRESENT", "ABSENT", "SICK", "PERMIT"];
const statusWord = (status: AttendanceStatus) =>
  status === "ABSENT" ? "Alpa" : ATTENDANCE_STATUS[status];

export default function Attendance() {
  const { role } = useRoleContext();
  if (role === ROLES.TEACHER) {
    return <TeacherAttendanceView />;
  }

  if (role === ROLES.ADMIN) {
    return <AdminAttendanceView />;
  }

  return (
    <StudentAttendanceView
      title={role === ROLES.PARENT ? "Kehadiran anak" : "Kehadiran saya"}
    />
  );
}

const DAY_KEYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const today = () => format(new Date(), "yyyy-MM-dd");

/**
 * Pelajaran guru di satu tanggal. Pelajaran yang ada di jadwal tapi belum punya
 * sesi absensi dibuatkan dulu, kecuali tanggalnya sudah lewat atau libur.
 * `reason` menjelaskan kenapa daftarnya kosong.
 */
const openSessions = async (userId: string, date: string) => {
  const sessions = await listAttendanceSessions({ date });
  const at = new Date(`${date}T00:00:00`);
  const day = DAY_KEYS[at.getDay()];
  const none = "Tidak ada pelajaran di tanggal ini";
  if (day === "SUN") return { sessions, reason: none };
  const dayOff = await getDayOff(at);
  if (dayOff) return { sessions, reason: dayOff };
  const known = new Set(sessions.map((session) => session.scheduleId));
  const missing = (
    await listSchedules({ teacherId: userId, dayOfWeek: day })
  ).filter((lesson) => !known.has(lesson.id));
  if (!missing.length) return { sessions, reason: none };
  if (date < today()) {
    return {
      sessions,
      reason: "Absensinya tidak pernah dibuka, dan harinya sudah lewat",
    };
  }
  await Promise.all(
    missing.map((lesson) =>
      createAttendanceSession({
        date,
        classId: lesson.classId,
        subjectId: lesson.subjectId,
        scheduleId: lesson.id,
        startTime: lesson.startTime,
        endTime: lesson.endTime,
      }),
    ),
  );
  return { sessions: await listAttendanceSessions({ date }), reason: none };
};

function TeacherAttendanceView() {
  const { userId = "" } = useRoleContext();
  const [date, setDate] = useState(today);
  const [pickedId, setPickedId] = useState("");
  const unsaved = useRef(false);
  /** Perpindahan yang menunggu jawaban, karena absensinya belum disimpan. */
  const [leaving, setLeaving] = useState<(() => void) | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ["attendance", "sessions", userId, date],
    queryFn: () => openSessions(userId, date),
    enabled: Boolean(userId),
    staleTime: 0,
  });
  const ownQuery = useQuery({
    queryKey: ["attendance", "teacher", userId, date],
    queryFn: () =>
      listTeacherAttendance({
        teacherId: userId,
        dateFrom: date,
        dateTo: date,
      }),
    enabled: Boolean(userId),
    staleTime: 0,
  });

  const sessions = [...(sessionsQuery.data?.sessions ?? [])].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );
  const session =
    sessions.find((item) => item.id === pickedId) ?? sessions[0] ?? null;
  const isLoading = sessionsQuery.isPending || ownQuery.isPending;

  /** Absensi yang sudah diisi tapi belum disimpan tidak boleh hilang diam-diam. */
  const leave = (go: () => void) => {
    if (unsaved.current) setLeaving(() => go);
    else go();
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Absensi kelas"
        facts={[
          format(new Date(`${date}T00:00:00`), "EEEE, d MMMM", { locale: id }),
          `${sessions.length} pelajaran`,
        ]}
        isLoading={isLoading}
      />

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="w-full sm:w-[200px]">
              <Label htmlFor="attendance-date">Tanggal</Label>
              <Input
                id="attendance-date"
                type="date"
                value={date}
                onChange={(event) => {
                  const next = event.target.value;
                  if (!next || next === date) return;
                  leave(() => {
                    setPickedId("");
                    setDate(next);
                  });
                }}
                className="mt-2"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="attendance-session">Pelajaran</Label>
              <Select
                value={session?.id ?? ""}
                onValueChange={(next) => {
                  if (!next || next === session?.id) return;
                  leave(() => setPickedId(next));
                }}
                disabled={!sessions.length}
              >
                <SelectTrigger id="attendance-session" className="w-full mt-2">
                  <SelectValue
                    placeholder={
                      isLoading
                        ? "Memuat pelajaran…"
                        : (sessionsQuery.data?.reason ?? "")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {sessions.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {[
                        item.className,
                        item.subjectName,
                        item.startTime &&
                          item.endTime &&
                          `${item.startTime} sampai ${item.endTime}`,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {sessionsQuery.isError && (
            <p role="alert" className="mt-4 text-destructive">
              {getErrorMessage(
                sessionsQuery.error,
                "Pelajaran belum bisa dimuat.",
              )}
            </p>
          )}
        </CardContent>
      </Card>

      {session && ownQuery.data && (
        <LessonAttendance
          key={session.id}
          session={session}
          date={date}
          userId={userId}
          own={ownQuery.data}
          onUnsaved={(value) => {
            unsaved.current = value;
          }}
        />
      )}

      <AlertDialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Absensi ini belum disimpan</AlertDialogTitle>
            <AlertDialogDescription>
              Kalau pindah sekarang, yang sudah kamu isi hilang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tetap di sini</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                unsaved.current = false;
                leaving?.();
              }}
            >
              Pindah
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Satu pelajaran. Dipasang ulang saat pelajarannya diganti, jadi tidak ada sisa isian. */
function LessonAttendance({
  session,
  date,
  userId,
  own,
  onUnsaved,
}: {
  session: AttendanceSessionSummary;
  date: string;
  userId: string;
  own: TeacherAttendanceSummary[];
  onUnsaved: (value: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [isBusy, setIsBusy] = useState(false);
  const [absentOpen, setAbsentOpen] = useState(false);
  const [absentType, setAbsentType] = useState<AttendanceStatus>("SICK");
  const [absentNote, setAbsentNote] = useState("");
  const [absentAllDay, setAbsentAllDay] = useState(false);
  const [edits, setEdits] = useState<Record<string, AttendanceStatus>>({});
  const [showMissing, setShowMissing] = useState(false);

  // Catatan untuk pelajaran ini lebih kuat daripada catatan sepanjang hari.
  const mine =
    own.find((item) => item.sessionId === session.id) ??
    own.find((item) => item.isAllDay);
  const takenByOther =
    session.takenByTeacherId && session.takenByTeacherId !== userId;
  const isFuture = date > today();
  const isStarted = !takenByOther && mine?.status === "PRESENT";
  const isClosed = Boolean(session.isClosed);

  const rosterQuery = useQuery({
    queryKey: ["attendance", "roster", session.id],
    queryFn: async () => {
      const [students, records] = await Promise.all([
        listClassStudents(session.classId),
        listAttendanceRecords({
          dateFrom: date,
          dateTo: date,
          subjectId: session.subjectId,
        }),
      ]);
      const saved = new Map(
        records
          .filter((record) => record.sessionId === session.id)
          .map((record) => [record.studentId, record.status]),
      );
      return students.map((student) => ({
        id: student.id,
        name: student.name,
        saved: (saved.get(student.id) ?? "") as AttendanceStatus | "",
      }));
    },
    enabled: isStarted || isClosed,
    staleTime: 0,
  });
  const students = (rosterQuery.data ?? []).map((student) => ({
    ...student,
    status: edits[student.id] ?? student.saved,
  }));
  const missing = students.filter((student) => !student.status).length;
  const present = students.filter(
    (student) => student.status === "PRESENT",
  ).length;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["attendance"] });

  const run = async (work: () => Promise<void>, failed: string) => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await work();
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, failed));
    } finally {
      setIsBusy(false);
    }
  };

  const change = (next: Record<string, AttendanceStatus>) => {
    setEdits(next);
    onUnsaved(true);
  };

  const start = () =>
    run(async () => {
      if (session.takenByTeacherId !== userId) {
        await updateAttendanceSession(session.id, {
          takenByTeacherId: userId,
        });
      }
      await createTeacherAttendance({
        sessionId: session.id,
        date,
        status: "PRESENT",
        isAllDay: false,
      });
      setAbsentOpen(false);
    }, "Pelajaran belum bisa dimulai.");

  const saveAbsence = () =>
    run(async () => {
      await createTeacherAttendance({
        sessionId: absentAllDay ? undefined : session.id,
        date,
        status: absentType,
        note: absentNote.trim() || undefined,
        isAllDay: absentAllDay,
      });
      setAbsentOpen(false);
      setAbsentNote("");
      setAbsentAllDay(false);
      setEdits({});
      onUnsaved(false);
      toast.success("Tercatat tidak hadir. Admin bisa mencarikan pengganti.");
    }, "Belum tersimpan.");

  const save = () => {
    if (missing) {
      setShowMissing(true);
      return;
    }
    void run(async () => {
      await upsertAttendanceRecords(
        session.id,
        students.map((student) => ({
          studentId: student.id,
          status: student.status,
        })),
      );
      await queryClient.invalidateQueries({
        queryKey: ["attendance", "roster", session.id],
      });
      setEdits({});
      setShowMissing(false);
      onUnsaved(false);
      toast.success(`Absensi ${session.className} tersimpan.`);
    }, "Absensi belum tersimpan.");
  };

  const state = takenByOther
    ? `Pelajaran ini diambil ${session.takenByTeacherName || "guru lain"}.`
    : isClosed
      ? "Batas mengisi absensi pelajaran ini sudah lewat. Kalau ada yang salah, hubungi admin."
      : mine && mine.status !== "PRESENT"
        ? `Kamu tercatat ${mine.status === "SICK" ? "sakit" : "izin"} ${mine.isAllDay ? "sepanjang hari" : "di pelajaran ini"}.`
        : isStarted
          ? "Kamu tercatat hadir di pelajaran ini."
          : isFuture
            ? "Absensi baru bisa diisi di hari pelajarannya."
            : session.teacherId !== userId
              ? `Kamu menggantikan ${session.teacherName || "guru lain"}.`
              : null;
  const mayWrite = !takenByOther && !isClosed;

  return (
    <>
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {state && <p className="text-muted-foreground">{state}</p>}
            {mayWrite && (
              <div className="flex flex-wrap gap-2">
                {!isStarted && (
                  <Button onClick={start} disabled={isBusy || isFuture}>
                    {isBusy ? "Sebentar..." : "Mulai pelajaran"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  aria-expanded={absentOpen}
                  onClick={() => setAbsentOpen((prev) => !prev)}
                >
                  Saya tidak hadir
                </Button>
              </div>
            )}
          </div>
          {mayWrite && absentOpen && (
            <div className="space-y-3 border-t pt-4">
              <div className="space-y-2">
                <Label htmlFor="absent-type">Kenapa</Label>
                <Select
                  value={absentType}
                  onValueChange={(value) =>
                    setAbsentType(value as AttendanceStatus)
                  }
                >
                  <SelectTrigger id="absent-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SICK">Sakit</SelectItem>
                    <SelectItem value="PERMIT">Izin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="absent-note">Alasan (boleh kosong)</Label>
                <Textarea
                  id="absent-note"
                  value={absentNote}
                  onChange={(event) => setAbsentNote(event.target.value)}
                  rows={3}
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
                <Button onClick={saveAbsence} disabled={isBusy}>
                  Simpan
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {(isStarted || (isClosed && !takenByOther)) && (
        <Card>
          <CardHeader className="roster-head">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-lg">
                {rosterQuery.isPending
                  ? "Memuat siswa..."
                  : `Hadir ${present} dari ${students.length}`}
              </CardTitle>
              {isStarted && mayWrite && students.length > 0 && (
                <div className="flex gap-2">
                  {(["PRESENT", "ABSENT"] as const).map((status) => (
                    <Button
                      key={status}
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        change(
                          Object.fromEntries(
                            students.map((student) => [student.id, status]),
                          ),
                        )
                      }
                    >
                      {status === "PRESENT" ? "Semua hadir" : "Semua alpa"}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {rosterQuery.isError && (
              <p role="alert" className="text-destructive">
                {getErrorMessage(rosterQuery.error, "Siswa belum bisa dimuat.")}
              </p>
            )}
            {students.map((student, index) => (
              <div
                key={student.id}
                className="attendance-row"
                data-missing={(showMissing && !student.status) || undefined}
              >
                <span>{index + 1}</span>
                <b>{student.name}</b>
                <div role="group" aria-label={`Kehadiran ${student.name}`}>
                  {STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      data-status={status}
                      aria-pressed={student.status === status}
                      disabled={!isStarted || !mayWrite}
                      onClick={() => change({ ...edits, [student.id]: status })}
                    >
                      {statusWord(status)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {rosterQuery.isSuccess && students.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                Belum ada siswa di kelas ini.
              </p>
            )}

            {isStarted && mayWrite && students.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t pt-4">
                {showMissing && missing > 0 && (
                  <p role="alert" className="text-destructive">
                    {missing} siswa belum diisi.
                  </p>
                )}
                <Button onClick={save} disabled={isBusy}>
                  {isBusy ? "Menyimpan..." : "Simpan absensi"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

const monthRange = (month: Date) => ({
  dateFrom: format(startOfMonth(month), "yyyy-MM-dd"),
  dateTo: format(endOfMonth(month), "yyyy-MM-dd"),
});

/** Catatan satu siswa di satu bulan; kosong selama yang baru masih dimuat. */
const useStudentMonth = (studentId: string, month: Date, enabled = true) =>
  useQuery({
    queryKey: ["attendance", "student", studentId, monthRange(month).dateFrom],
    queryFn: () => listAttendanceRecords({ studentId, ...monthRange(month) }),
    enabled: enabled && Boolean(studentId),
    staleTime: 0,
  });

function StudentAttendanceView({ title }: { title: string }) {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const viewed = useViewedStudent();
  const { studentId, hasNoChildren } = viewed;

  const recordsQuery = useStudentMonth(studentId, currentMonth);
  const records = recordsQuery.data ?? [];
  const missed = records.filter((record) => record.status !== "PRESENT");
  const count = (status: AttendanceStatus) =>
    records.filter((record) => record.status === status).length;
  const isLoading = !hasNoChildren && recordsQuery.isPending;
  const error = viewed.error ?? recordsQuery.error;

  return (
    <div className="space-y-6">
      <PageHead
        title={title}
        facts={
          hasNoChildren
            ? [NO_CHILDREN]
            : records.length
              ? [
                  `Hadir ${Math.round((count("PRESENT") / records.length) * 100)}%`,
                  `alpa ${count("ABSENT")}`,
                  `sakit ${count("SICK")}`,
                  `izin ${count("PERMIT")} dari ${records.length} catatan bulan ini`,
                ]
              : ["Belum ada catatan bulan ini"]
        }
        isLoading={isLoading && !error}
      >
        <ChildPicker {...viewed} />
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Absensi belum bisa dimuat.")}
        </p>
      )}

      {!hasNoChildren && (
        <div className="grid items-start gap-6 md:grid-cols-3">
          <div className="md:col-span-2">
            <AttendanceMonth
              month={currentMonth}
              onMonthChange={setCurrentMonth}
              records={records}
            />
          </div>

          {missed.length > 0 ? (
            <List>
              {missed.map((record) => (
                <Row
                  key={record.id}
                  before={
                    <DateMark
                      date={record.date}
                      hue={STATUS_HUES[record.status]}
                    />
                  }
                  title={record.subjectName}
                  detail={[format(record.date, "EEEE", { locale: id })]}
                  text={record.note}
                >
                  <span className="count">
                    <b>{statusWord(record.status as AttendanceStatus)}</b>
                  </span>
                </Row>
              ))}
            </List>
          ) : (
            records.length > 0 && (
              <p className="text-muted-foreground">
                Selalu hadir sepanjang bulan ini.
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}

function AdminAttendanceView() {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [viewType, setViewType] = useState<"students" | "teachers">("students");
  const [picked, setPicked] = useState({ students: "", teachers: "" });
  const isStudents = viewType === "students";

  const peopleQuery = useQuery({
    queryKey: ["attendance", "people", viewType],
    queryFn: () => (isStudents ? listStudents() : listTeachers()),
    staleTime: 0,
  });
  const people = peopleQuery.data ?? [];
  const personId =
    (people.find((person) => person.id === picked[viewType]) ?? people[0])
      ?.id ?? "";

  const studentQuery = useStudentMonth(personId, currentMonth, isStudents);
  const teacherQuery = useQuery({
    queryKey: [
      "attendance",
      "teacher-month",
      personId,
      monthRange(currentMonth).dateFrom,
    ],
    queryFn: () =>
      listTeacherAttendance({
        teacherId: personId,
        ...monthRange(currentMonth),
      }),
    enabled: !isStudents && Boolean(personId),
    staleTime: 0,
  });
  const recordsQuery = isStudents ? studentQuery : teacherQuery;
  const shown = recordsQuery.data ?? [];
  const error = peopleQuery.error ?? recordsQuery.error;
  const isEmpty = peopleQuery.isSuccess && !people.length;

  return (
    <div className="space-y-6">
      <PageHead
        title="Absensi"
        facts={
          isEmpty
            ? [isStudents ? "Belum ada siswa" : "Belum ada guru"]
            : shown.length
              ? [
                  `${shown.filter((item) => item.status === "PRESENT").length} dari ${shown.length} catatan bulan ini hadir`,
                ]
              : ["Belum ada catatan bulan ini"]
        }
        isLoading={!isEmpty && !error && recordsQuery.isPending}
      >
        <Select
          value={viewType}
          onValueChange={(value) =>
            setViewType(value as "students" | "teachers")
          }
        >
          <SelectTrigger
            className="w-full md:w-[200px]"
            aria-label="Siswa atau guru"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="students">Siswa</SelectItem>
            <SelectItem value="teachers">Guru</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={personId}
          onValueChange={(value) =>
            value && setPicked((prev) => ({ ...prev, [viewType]: value }))
          }
          disabled={!people.length}
        >
          <SelectTrigger
            className="w-full md:w-[320px]"
            aria-label={isStudents ? "Pilih siswa" : "Pilih guru"}
          >
            <SelectValue
              placeholder={isStudents ? "Pilih siswa..." : "Pilih guru..."}
            />
          </SelectTrigger>
          <SelectContent>
            {people.map((person) => (
              <SelectItem key={person.id} value={person.id}>
                {person.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHead>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Absensi belum bisa dimuat.")}
        </p>
      )}

      <AttendanceMonth
        month={currentMonth}
        onMonthChange={setCurrentMonth}
        records={shown}
      />
    </div>
  );
}
