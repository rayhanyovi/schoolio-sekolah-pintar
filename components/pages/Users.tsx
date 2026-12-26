"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { copyText } from "@/lib/copy-text";
import { toast } from "sonner";
import { useFrozen } from "@/hooks/use-frozen";
import { plainEmail } from "@/lib/email";
import { getErrorMessage as reason } from "@/lib/utils";
import { LinkUserDialog } from "@/components/admin/LinkUserDialog";
import { UserCard } from "@/components/admin/UserCard";
import {
  emptyUser,
  ROLE_NAMES as NAMES,
  UserFormDialog,
  type UserFormData,
} from "@/components/admin/UserFormDialog";
import type { RowAction } from "@/components/dash/List";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ROLES, type Role } from "@/lib/constants";
import { listClasses } from "@/lib/handlers/classes";
import { getSchoolProfile } from "@/lib/handlers/settings";
import {
  createParentInvite,
  createUser,
  deleteUser,
  linkParentStudent,
  listParents,
  listStudents,
  listTeachers,
  resetUserPasswordToDefault,
  unlinkParentStudent,
  updateUser,
  updateUserProfile,
} from "@/lib/handlers/users";
import type { ClassSummary, UserSummary } from "@/lib/schemas";
import { STUDENT_STATUSES } from "@/lib/student-status";

type Tab = "STUDENT" | "TEACHER" | "PARENT";

/** What the class filter can show besides one class. */
const ALL = "all";
const WITHOUT_CLASS = "without";
const LEFT = "left";

const childrenOf = (parent: UserSummary) =>
  (parent.parentLinks ?? []).map((link) => link.studentId);

/** Adds and removes links until exactly `wanted` is left. */
const syncLinks = (
  current: string[],
  wanted: string[],
  pair: (id: string) => [parentId: string, studentId: string],
) =>
  Promise.all([
    ...wanted
      .filter((id) => !current.includes(id))
      .map((id) => linkParentStudent(...pair(id))),
    ...current
      .filter((id) => !wanted.includes(id))
      .map((id) => unlinkParentStudent(...pair(id))),
  ]);

type Shared = { title: string; hint: string; text: string; label: string };

/** A code to pass on, with a button that copies it. */
function ShareDialog({
  shared: current,
  onClose,
}: {
  shared: Shared | null;
  onClose: () => void;
}) {
  const isOpen = current !== null;
  const shared = useFrozen(isOpen, current);
  const copy = async () => {
    if (!shared) return;
    try {
      await copyText(shared.text);
      toast.success("Tersalin");
    } catch {
      toast.error("Belum bisa disalin otomatis. Pilih teksnya lalu salin.");
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{shared?.title}</DialogTitle>
          <DialogDescription>{shared?.hint}</DialogDescription>
        </DialogHeader>
        <p className="select-all whitespace-pre-line break-words rounded-xl bg-muted px-4 py-3">
          {shared?.text}
        </p>
        <Button onClick={() => void copy()}>{shared?.label}</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function Users({ isSaasMode = false }: { isSaasMode?: boolean }) {
  const [tab, setTab] = useState<Tab>("STUDENT");
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [parents, setParents] = useState<UserSummary[]>([]);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState(ALL);
  const [form, setForm] = useState<UserFormData | null>(null);
  const [linking, setLinking] = useState<UserSummary | null>(null);
  const [shared, setShared] = useState<Shared | null>(null);

  const load = useCallback(async () => {
    try {
      const [studentRows, teacherRows, parentRows, classRows] =
        await Promise.all([
          listStudents({ includeAllAcademicYears: true, includeInactive: true }),
          listTeachers(),
          listParents(),
          listClasses(),
        ]);
      setStudents(studentRows);
      setTeachers(teacherRows);
      setParents(parentRows);
      setClasses(classRows);
    } catch (error) {
      toast.error(reason(error, "Daftar pengguna belum bisa dimuat"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const classNames = useMemo(
    () => new Map(classes.map((item) => [item.id, item.name])),
    [classes],
  );
  const studentNames = useMemo(
    () => new Map(students.map((item) => [item.id, item.name])),
    [students],
  );
  const parentsOf = useMemo(() => {
    const map = new Map<string, UserSummary[]>();
    for (const parent of parents) {
      for (const id of childrenOf(parent)) {
        map.set(id, [...(map.get(id) ?? []), parent]);
      }
    }
    return map;
  }, [parents]);

  const statusOf = (student: UserSummary) =>
    student.studentProfile?.status ?? "ACTIVE";
  const active = students.filter((item) => statusOf(item) === "ACTIVE");
  const isWithoutClass = (student: UserSummary) =>
    !classNames.has(student.studentProfile?.classId ?? "");
  const withoutClass = active.filter(isWithoutClass);

  const inFilter = (student: UserSummary) => {
    if (classFilter === LEFT) return statusOf(student) !== "ACTIVE";
    if (statusOf(student) !== "ACTIVE") return false;
    if (classFilter === ALL) return true;
    if (classFilter === WITHOUT_CLASS) return isWithoutClass(student);
    return student.studentProfile?.classId === classFilter;
  };
  const query = search.trim().toLowerCase();
  const shown = {
    STUDENT: students.filter(inFilter),
    TEACHER: teachers,
    PARENT: parents,
  }[tab].filter(
    (user) =>
      user.name.toLowerCase().includes(query) ||
      (user.email ?? "").toLowerCase().includes(query),
  );

  const shareSchool = async () => {
    try {
      const school = await getSchoolProfile();
      const code = school.schoolCode?.trim() ?? "";
      const schoolId = typeof school.id === "string" ? school.id : "";
      const params = new URLSearchParams(
        schoolId ? { schoolId } : { schoolCode: code },
      );
      setShared({
        title: "Undang ke sekolah",
        hint: "Kirim pesan ini ke guru dan siswa. Mereka mendaftar sendiri, lalu muncul di daftar ini.",
        text: [
          `Ayo gabung ke ${school.name} di Schoolio.`,
          `Daftar di: ${window.location.origin}/auth?${params}`,
          code && `Kode sekolah: ${code}`,
        ]
          .filter(Boolean)
          .join("\n"),
        label: "Salin pesan",
      });
    } catch (error) {
      toast.error(reason(error, "Kode sekolah belum bisa dimuat"));
    }
  };

  const inviteParent = async (student: UserSummary) => {
    try {
      const invite = await createParentInvite(student.id);
      const until = new Date(invite.expiresAt).toLocaleDateString("id-ID", {
        dateStyle: "long",
      });
      setShared({
        title: `Undang orang tua ${student.name}`,
        hint: `Kode ini dipakai saat orang tuanya mendaftar, dan berlaku sampai ${until}.`,
        text: invite.code,
        label: "Salin kode",
      });
    } catch (error) {
      toast.error(reason(error, "Kode undangan belum bisa dibuat"));
    }
  };

  const save = async (data: UserFormData) => {
    const payload = {
      name: data.name.trim(),
      email: data.email.trim(),
      role: data.role,
      phone: data.phone.trim() || null,
    };
    if (data.id) {
      await updateUser(data.id, payload);
      if (data.role === ROLES.STUDENT) {
        await updateUserProfile(data.id, {
          studentProfile: {
            // Kelas dari tahun ajaran lain tidak ada di pilihan, jangan ikut terhapus.
            classId: data.classId === form?.classId ? undefined : data.classId,
            gender: data.gender,
            status: data.status,
          },
        });
      }
    }
    const id =
      data.id ??
      (
        await createUser({
          ...payload,
          classId: data.classId,
          gender: data.gender,
        })
      ).id;
    if (data.role === ROLES.PARENT) {
      const current = parents.find((item) => item.id === id);
      try {
        await syncLinks(
          current ? childrenOf(current) : [],
          data.childIds,
          (studentId) => [id, studentId],
        );
      } catch (error) {
        if (data.id) throw error;
        // Akunnya sudah jadi; mencoba lagi dari formulir ini akan bentrok email.
        setForm(null);
        toast.error("Akun dibuat, tapi belum terhubung ke anaknya. Atur lewat Ubah.");
        await load();
        return;
      }
    }
    setForm(null);
    toast.success(
      data.id
        ? "Data diperbarui"
        : "Akun dibuat. Kata sandi awalnya dari pengaturan server, dan diganti saat masuk pertama.",
    );
    await load();
  };

  const saveParents = async (parentIds: string[]) => {
    if (!linking) return;
    await syncLinks(
      (parentsOf.get(linking.id) ?? []).map((parent) => parent.id),
      parentIds,
      (parentId) => [parentId, linking.id],
    );
    setLinking(null);
    toast.success("Hubungan disimpan");
    await load();
  };

  const run = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      toast.success(done);
      await load();
    } catch (error) {
      toast.error(reason(error, "Belum berhasil"));
    }
  };

  const edit = (user: UserSummary) =>
    setForm({
      id: user.id,
      name: user.name,
      email: user.email ?? "",
      phone: user.phone ?? "",
      role: user.role as Role,
      classId: classNames.has(user.studentProfile?.classId ?? "")
        ? (user.studentProfile?.classId ?? null)
        : null,
      gender: user.studentProfile?.gender ?? null,
      status: statusOf(user),
      childIds: childrenOf(user),
    });

  const actionsFor = (user: UserSummary): (RowAction | false)[] => [
    { label: "Ubah", onSelect: () => edit(user) },
    tab === "STUDENT" && {
      label: "Atur orang tua",
      onSelect: () => setLinking(user),
    },
    tab === "STUDENT" && {
      label: "Undang orang tua",
      onSelect: () => void inviteParent(user),
    },
    !isSaasMode && {
      label: "Kembalikan kata sandi awal",
      danger: true,
      warning:
        "Kata sandinya sekarang tidak berlaku lagi, dan harus diganti saat masuk berikutnya.",
      onSelect: () =>
        void run(
          () => resetUserPasswordToDefault(user.id),
          "Kata sandi kembali ke awal",
        ),
    },
    {
      label: "Hapus",
      danger: true,
      onSelect: () => void run(() => deleteUser(user.id), "Akun dihapus"),
    },
  ];

  const noteFor = (user: UserSummary) => {
    if (tab === "STUDENT") {
      if (statusOf(user) !== "ACTIVE") return STUDENT_STATUSES[statusOf(user)];
      return (
        classNames.get(user.studentProfile?.classId ?? "") ??
        "Belum punya kelas"
      );
    }
    if (tab === "PARENT") {
      const children = childrenOf(user).flatMap(
        (id) => studentNames.get(id) ?? [],
      );
      return children.length
        ? `Orang tua ${children.join(", ")}`
        : "Belum terhubung ke siswa";
    }
    return undefined;
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Pengguna"
        facts={[
          `${active.length} siswa`,
          `${teachers.length} guru`,
          `${parents.length} orang tua`,
        ]}
        isLoading={isLoading}
      >
        {isSaasMode ? (
          <Button onClick={() => void shareSchool()}>Undang ke sekolah</Button>
        ) : (
          <Button onClick={() => setForm(emptyUser(tab))}>
            Tambah {NAMES[tab]}
          </Button>
        )}
      </PageHead>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setTab(value as Tab);
            setSearch("");
          }}
        >
          <TabsList>
            <TabsTrigger value="STUDENT">Siswa</TabsTrigger>
            <TabsTrigger value="TEACHER">Guru</TabsTrigger>
            <TabsTrigger value="PARENT">Orang tua</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row">
          {tab === "STUDENT" && (
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-full sm:w-52" aria-label="Kelas">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua kelas</SelectItem>
                <SelectItem value={WITHOUT_CLASS}>
                  Belum punya kelas
                  {withoutClass.length > 0 && ` (${withoutClass.length})`}
                </SelectItem>
                <SelectItem value={LEFT}>Lulus, pindah, tidak aktif</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Input
            type="search"
            aria-label={`Cari ${NAMES[tab]}`}
            placeholder="Cari nama atau email"
            autoComplete="off"
            className="sm:w-64"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {!isLoading && (
        <List>
          {shown.map((user) => (
            <UserCard
              key={user.id}
              name={user.name}
              detail={[
                plainEmail(user.email),
                tab === "STUDENT" &&
                  (parentsOf.get(user.id)?.length
                    ? `orang tua ${parentsOf
                        .get(user.id)
                        ?.map((parent) => parent.name)
                        .join(" dan ")}`
                    : "belum ada orang tua"),
              ]}
              note={noteFor(user)}
              actions={actionsFor(user)}
            />
          ))}
          {shown.length === 0 && (
            <p className="none">
              {query || (tab === "STUDENT" && classFilter !== ALL)
                ? "Tidak ada yang cocok."
                : `Belum ada ${NAMES[tab]}.`}
            </p>
          )}
        </List>
      )}

      <UserFormDialog
        user={form}
        classes={classes}
        students={active}
        onSubmit={save}
        onClose={() => setForm(null)}
      />
      <LinkUserDialog
        student={linking}
        parents={parents}
        linkedIds={
          linking
            ? (parentsOf.get(linking.id) ?? []).map((parent) => parent.id)
            : []
        }
        onSave={saveParents}
        onClose={() => setLinking(null)}
      />
      <ShareDialog shared={shared} onClose={() => setShared(null)} />
    </div>
  );
}
