"use client";

import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClassFormValues, ClassSummary, MajorSummary, TeacherOption } from "@/lib/schemas";
import { GRADES } from "@/lib/constants";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** "X TKR 1": nama yang diusulkan dari tingkat, jurusan, dan kelompoknya. */
const suggestName = ({ grade, major, section }: ClassFormValues) =>
  [ROMAN[grade] ?? grade, major, section].filter(Boolean).join(" ");

/** Nama yang ditulis sendiri tidak ditimpa; yang masih usulan ikut berubah. */
const renamed = (prev: ClassFormValues, change: Partial<ClassFormValues>) => {
  const isSuggested = !prev.name.trim() || prev.name === suggestName(prev);
  return isSuggested ? suggestName({ ...prev, ...change }) : prev.name;
};

type FormProps = {
  classData: ClassSummary | null;
  teachers: TeacherOption[];
  majors: MajorSummary[];
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSubmit: (data: ClassFormValues) => Promise<void>;
};

function ClassForm({
  classData,
  teachers,
  majors,
  onSubmit,
  onClose,
}: FormProps & { onClose: () => void }) {
  const { isSaving, problem, setProblem, save } = useSave();
  const [formData, setFormData] = useState<ClassFormValues>({
    name: classData?.name ?? "",
    grade: classData?.grade ?? 10,
    major: classData?.major ?? "",
    section: classData?.section ?? "",
    homeroomTeacherId: classData?.homeroomTeacherId ?? "",
  });
  const majorOptions = useMemo(() => {
    const names = new Map(
      majors.map((major) => [major.code.trim().toUpperCase(), major.name?.trim()]),
    );
    // Jurusan yang sudah dihapus tetap tampil di kelas yang masih memakainya.
    const own = classData?.major?.trim();
    if (own && !names.has(own)) names.set(own, "");
    return [...names]
      .filter(([code]) => code)
      .map(([code, name]) => ({
        value: code,
        label: name && name !== code ? `${code} - ${name}` : code,
      }));
  }, [majors, classData]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.name.trim() || !formData.section.trim()) {
      setProblem("Kelompok dan nama kelas wajib diisi.");
      return;
    }
    void save(async () => {
      await onSubmit({ ...formData, name: formData.name.trim() });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="grade">Tingkat</Label>
          <Select
            value={formData.grade.toString()}
            onValueChange={(value) => {
              const grade = parseInt(value);
              setFormData((prev) => ({
                ...prev,
                grade,
                name: renamed(prev, { grade }),
              }));
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GRADES.map((g) => (
                <SelectItem key={g} value={g.toString()}>
                  Kelas {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="section">Kelompok</Label>
          <Input
            id="section"
            value={formData.section}
            onChange={(e) => {
              const section = e.target.value.toUpperCase();
              setFormData((prev) => ({
                ...prev,
                section,
                name: renamed(prev, { section }),
              }));
            }}
            placeholder="A, B, C..."
            maxLength={2}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="major">Jurusan (boleh kosong)</Label>
        <Select
          value={formData.major || "none"}
          onValueChange={(value) => {
            const majorValue = value === "none" ? "" : value;
            setFormData((prev) => ({
              ...prev,
              major: majorValue,
              name: renamed(prev, { major: majorValue }),
            }));
          }}
        >
          <SelectTrigger id="major">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Tanpa jurusan</SelectItem>
            {majorOptions.map((major) => (
              <SelectItem key={major.value} value={major.value}>
                {major.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Nama kelas</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="X RPL A"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="teacher">Wali kelas (boleh kosong)</Label>
        <Select
          value={formData.homeroomTeacherId || "none"}
          onValueChange={(value) =>
            setFormData({
              ...formData,
              homeroomTeacherId: value === "none" ? "" : value,
            })
          }
        >
          <SelectTrigger id="teacher">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Belum ditentukan</SelectItem>
            {teachers.map((teacher) => (
              <SelectItem key={teacher.id} value={teacher.id}>
                {teacher.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!classData && (
        <p className="text-sm text-muted-foreground">
          Kelas ini masuk ke tahun ajaran yang sedang aktif.
        </p>
      )}

      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}

export function ClassFormDialog({
  open,
  onOpenChange,
  classData = null,
  ...form
}: Omit<FormProps, "classData"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classData?: ClassSummary | null;
}) {
  const shown = useFrozen(open, classData);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown ? "Ubah kelas" : "Tambah kelas"}</DialogTitle>
        </DialogHeader>
        <ClassForm
          {...form}
          classData={shown}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
