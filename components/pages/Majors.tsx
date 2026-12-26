"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { List, Row, RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRoleContext } from "@/hooks/useRoleContext";
import { listClasses } from "@/lib/handlers/classes";
import {
  createMajor,
  deleteMajor,
  listMajors,
  listMajorTeachers,
  setMajorTeachers,
  updateMajor,
} from "@/lib/handlers/majors";
import { listTeachers } from "@/lib/handlers/users";
import type { ClassSummary, MajorSummary, UserSummary } from "@/lib/schemas";

type Draft = { id: string | null; code: string; name: string; description: string };

const reason = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

function TeacherPicker({
  teachers,
  current,
  onSave,
  onClose,
}: {
  teachers: UserSummary[];
  current: string[];
  onSave: (ids: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(current);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      await onSave(chosen);
    } catch (error) {
      toast.error(reason(error, "Guru jurusan belum tersimpan"));
      setIsSaving(false);
    }
  };

  return (
    <>
      <ScrollArea className="h-[320px] rounded-xl border px-3 py-1">
        {teachers.map((teacher) => (
          <label
            key={teacher.id}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <Checkbox
              checked={chosen.includes(teacher.id)}
              onCheckedChange={(checked) =>
                setChosen((now) =>
                  checked
                    ? [...now, teacher.id]
                    : now.filter((id) => id !== teacher.id),
                )
              }
            />
            {teacher.name}
          </label>
        ))}
        {teachers.length === 0 && (
          <p className="py-3 text-muted-foreground">Belum ada guru.</p>
        )}
      </ScrollArea>
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button onClick={() => void save()} disabled={isSaving}>
          Simpan
        </Button>
      </DialogFooter>
    </>
  );
}

export default function Majors() {
  const { role } = useRoleContext();
  const isAdmin = role === "ADMIN";
  const [majors, setMajors] = useState<MajorSummary[]>([]);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [teachersOf, setTeachersOf] = useState<Record<string, UserSummary[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problem, setProblem] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [open, setOpen] = useState<MajorSummary | null>(null);
  const [assigning, setAssigning] = useState<MajorSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const [majorRows, classRows, teacherRows] = await Promise.all([
        listMajors(),
        listClasses(),
        listTeachers(),
      ]);
      const linked = await Promise.all(
        majorRows.map(
          async (major) => [major.id, await listMajorTeachers(major.id)] as const,
        ),
      );
      setMajors(majorRows);
      setClasses(classRows);
      setTeachers(teacherRows);
      setTeachersOf(Object.fromEntries(linked));
    } catch (error) {
      toast.error(reason(error, "Jurusan belum bisa dimuat"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const classesOf = (major: MajorSummary) =>
    classes.filter(
      (item) => item.major?.toUpperCase() === major.code.toUpperCase(),
    );

  const startDraft = (next: Draft) => {
    setProblem("");
    setDraft(next);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    const name = draft.name.trim();
    if (!code || !name) {
      setProblem("Nama dan singkatannya wajib diisi.");
      return;
    }
    const payload = { code, name, description: draft.description.trim() };
    setProblem("");
    setIsSaving(true);
    try {
      if (draft.id) await updateMajor(draft.id, payload);
      else await createMajor(payload);
      setDraft(null);
      toast.success(draft.id ? "Jurusan diperbarui" : "Jurusan ditambahkan");
      await load();
    } catch (error) {
      setProblem(reason(error, "Jurusan belum tersimpan."));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (major: MajorSummary) => {
    try {
      await deleteMajor(major.id);
      toast.success("Jurusan dihapus");
      await load();
    } catch (error) {
      toast.error(reason(error, "Jurusan belum bisa dihapus"));
    }
  };

  if (!isAdmin) {
    return (
      <PageHead title="Jurusan" facts={["Halaman ini untuk admin sekolah"]} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Jurusan"
        facts={[`${majors.length} jurusan`, `${classes.length} kelas`]}
        isLoading={isLoading}
      >
        <Button
          onClick={() =>
            startDraft({ id: null, code: "", name: "", description: "" })
          }
        >
          Tambah jurusan
        </Button>
      </PageHead>

      {!isLoading && (
        <List>
          {majors.map((major) => {
            const own = classesOf(major);
            const students = own.reduce((sum, item) => sum + item.studentCount, 0);
            return (
              <Row
                key={major.id}
                title={major.name}
                onOpen={() => setOpen(major)}
                detail={[
                  major.code,
                  `${teachersOf[major.id]?.length ?? 0} guru`,
                ]}
                text={major.description}
              >
                <span className="count">
                  <b>{own.length} kelas</b>
                  {students} siswa
                </span>
                <RowMenu
                  about={major.name}
                  actions={[
                    {
                      label: "Ubah",
                      onSelect: () =>
                        startDraft({
                          id: major.id,
                          code: major.code,
                          name: major.name,
                          description: major.description ?? "",
                        }),
                    },
                    { label: "Atur guru", onSelect: () => setAssigning(major) },
                    {
                      label: "Hapus",
                      danger: true,
                      onSelect: () => void remove(major),
                    },
                  ]}
                />
              </Row>
            );
          })}
          {majors.length === 0 && (
            <p className="none">
              Belum ada jurusan. SMP dan sekolah tanpa jurusan boleh melewati
              halaman ini.
            </p>
          )}
        </List>
      )}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{open?.name}</SheetTitle>
            <SheetDescription>
              {open?.description || "Kelas dan guru di jurusan ini."}
            </SheetDescription>
          </SheetHeader>
          {open && (
            <div className="mt-6 space-y-6">
              <section>
                <h3 className="mb-2 font-semibold">Kelas</h3>
                <ul>
                  {classesOf(open).map((item) => (
                    <li key={item.id} className="border-b py-2.5 last:border-0">
                      {item.name}
                      <span className="block text-sm text-muted-foreground">
                        {[
                          `${item.studentCount} siswa`,
                          item.homeroomTeacher &&
                            `wali kelas ${item.homeroomTeacher}`,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </li>
                  ))}
                </ul>
                {classesOf(open).length === 0 && (
                  <p className="text-muted-foreground">Belum ada kelas.</p>
                )}
              </section>
              <section>
                <h3 className="mb-2 font-semibold">Guru</h3>
                <ul>
                  {(teachersOf[open.id] ?? []).map((teacher) => (
                    <li
                      key={teacher.id}
                      className="border-b py-2.5 last:border-0"
                    >
                      {teacher.name}
                    </li>
                  ))}
                </ul>
                {!teachersOf[open.id]?.length && (
                  <p className="text-muted-foreground">Belum ada guru.</p>
                )}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={draft !== null} onOpenChange={(next) => !next && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {draft?.id ? "Ubah jurusan" : "Tambah jurusan"}
            </DialogTitle>
            <DialogDescription>
              {draft?.id
                ? "Kelas di jurusan ini ikut memakai singkatan yang baru."
                : "Jurusan ini jadi pilihan saat membuat kelas."}
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={save} noValidate className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="major-name">Nama</Label>
                <Input
                  id="major-name"
                  value={draft.name}
                  placeholder="Contoh: Rekayasa Perangkat Lunak"
                  autoComplete="off"
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="major-code">Singkatan</Label>
                <Input
                  id="major-code"
                  className="max-w-40 uppercase placeholder:normal-case"
                  value={draft.code}
                  maxLength={10}
                  placeholder="Contoh: RPL"
                  autoComplete="off"
                  onChange={(event) =>
                    setDraft({ ...draft, code: event.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="major-description">Keterangan (boleh kosong)</Label>
                <Input
                  id="major-description"
                  value={draft.description}
                  autoComplete="off"
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                />
              </div>
              <p role="alert" className="text-destructive empty:hidden">
                {problem}
              </p>
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDraft(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSaving}>
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={assigning !== null}
        onOpenChange={(next) => !next && setAssigning(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Guru {assigning?.name}</DialogTitle>
            <DialogDescription>
              Satu guru boleh ada di beberapa jurusan.
            </DialogDescription>
          </DialogHeader>
          {assigning && (
            <TeacherPicker
              key={assigning.id}
              teachers={teachers}
              current={(teachersOf[assigning.id] ?? []).map((item) => item.id)}
              onSave={async (ids) => {
                await setMajorTeachers(assigning.id, ids);
                setAssigning(null);
                toast.success("Guru jurusan disimpan");
                await load();
              }}
              onClose={() => setAssigning(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
