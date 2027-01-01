"use client";

import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Plus, Search } from "lucide-react";
import {
  ChildPicker,
  NO_CHILDREN,
  useViewedStudent,
} from "@/components/dash/ChildPicker";
import { List, Row, RowMenu } from "@/components/dash/List";
import { ClassMark, SubjectMark } from "@/components/dash/marks";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { FileInput } from "@/components/ui/file-input";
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
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import {
  addMaterialAttachment,
  createMaterial,
  deleteMaterial,
  deleteMaterialAttachment,
  listMaterials,
  materialFileUrl,
  updateMaterial,
} from "@/lib/handlers/materials";
import { listSchedules } from "@/lib/handlers/schedules";
import {
  confirmUploadIntent,
  createUploadIntent,
  uploadContentWithSignedUrl,
} from "@/lib/handlers/uploads";
import { classSubjects } from "@/lib/class-subjects";
import type { MaterialSummary, ScheduleSummary } from "@/lib/schemas";
import {
  getUploadMimeType,
  getUploadProblem,
  UPLOAD_ACCEPT,
  UPLOAD_HINT,
} from "@/lib/upload-rules";
import { sha256Hex } from "@/lib/sha256";
import { getErrorMessage } from "@/lib/utils";

export default function Materials() {
  const { role } = useRoleContext();
  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return <TeacherMaterialsView />;
  }
  return (
    <StudentMaterialsView
      title={role === ROLES.PARENT ? "Materi anak" : "Materi"}
    />
  );
}

/** Semua materi yang boleh dilihat akun ini; menyaringnya cukup di sini. */
const useMaterials = () => {
  const { userId } = useRoleContext();
  return useQuery({
    queryKey: ["materials", userId],
    queryFn: () => listMaterials(),
    staleTime: 0,
  });
};

function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative flex-1">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        aria-label="Cari materi"
        autoComplete="off"
        placeholder="Cari materi"
        className="pl-10"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

const hasTitle = (material: MaterialSummary, search: string) =>
  material.title.toLowerCase().includes(search.trim().toLowerCase());

function TeacherMaterialsView() {
  const { toast } = useToast();
  const { role, userId } = useRoleContext();
  const queryClient = useQueryClient();
  const materialsQuery = useMaterials();
  const schedulesQuery = useQuery({
    queryKey: ["schedules", userId],
    queryFn: () => listSchedules(),
    staleTime: 0,
  });
  const materials = materialsQuery.data ?? [];
  const lessons = classSubjects(schedulesQuery.data ?? []);

  const [lessonKey, setLessonKey] = useState("all");
  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialSummary | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const lesson = lessons.find((item) => item.key === lessonKey);
  const shown = materials.filter(
    (item) =>
      hasTitle(item, search) &&
      (!lesson ||
        (item.classId === lesson.classId &&
          item.subjectId === lesson.subjectId)),
  );
  const opened = materials.find((item) => item.id === openId) ?? null;
  const error = materialsQuery.error ?? schedulesQuery.error;
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: ["materials", userId] });

  const openForm = (material: MaterialSummary | null) => {
    setEditing(material);
    setIsFormOpen(true);
  };

  const handleSave = async (draft: MaterialDraft) => {
    if (editing) await updateMaterial(editing.id, draft);
    else await createMaterial(draft);
    toast({ title: editing ? "Materi diperbarui" : "Materi ditambahkan" });
    // Materi baru tidak tersembunyi oleh saringan yang sedang dipakai.
    if (!editing) {
      setLessonKey("all");
      setSearch("");
    }
    await reload();
  };

  const handleDelete = async (materialId: string) => {
    try {
      await deleteMaterial(materialId);
      toast({ title: "Materi dihapus" });
      await reload();
    } catch (problem) {
      toast({
        title: "Materi belum terhapus",
        description: getErrorMessage(problem),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Materi"
        facts={[
          `${materials.length} materi`,
          `${new Set(materials.map((item) => item.subjectId)).size} mata pelajaran`,
        ]}
        isLoading={materialsQuery.isPending}
      >
        <Button onClick={() => openForm(null)}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah materi
        </Button>
      </PageHead>

      <div className="flex flex-col gap-4 sm:flex-row">
        <Select value={lesson?.key ?? "all"} onValueChange={setLessonKey}>
          <SelectTrigger
            className="w-full sm:w-[300px]"
            aria-label="Kelas dan mata pelajaran"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua kelas dan mata pelajaran</SelectItem>
            {lessons.map((item) => (
              <SelectItem key={item.key} value={item.key}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchField value={search} onChange={setSearch} />
      </div>

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Materi belum bisa dimuat.")}
        </p>
      )}

      {shown.length > 0 && (
        <ByMonth materials={shown}>
          {(material) => (
            <MaterialCard
              key={material.id}
              material={material}
              onView={() => setOpenId(material.id)}
              onEdit={() => openForm(material)}
              onDelete={() => handleDelete(material.id)}
              showActions
            />
          )}
        </ByMonth>
      )}
      {materialsQuery.isSuccess && shown.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          {materials.length
            ? "Tidak ada materi yang cocok."
            : "Belum ada materi."}
        </p>
      )}

      <MaterialFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        material={editing}
        schedules={schedulesQuery.data ?? []}
        isAdmin={role === ROLES.ADMIN}
        onSave={handleSave}
      />
      <MaterialSheet
        material={opened}
        from={opened?.className}
        onClose={() => setOpenId(null)}
        onChanged={reload}
      />
    </div>
  );
}

function StudentMaterialsView({ title }: { title: string }) {
  const viewed = useViewedStudent();
  const { classId, hasNoChildren } = viewed;
  const materialsQuery = useMaterials();
  const [subjectId, setSubjectId] = useState("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const own = hasNoChildren
    ? []
    : (materialsQuery.data ?? []).filter(
        (item) =>
          classId === undefined || !item.classId || item.classId === classId,
      );
  // Hanya mata pelajaran yang memang punya materi.
  const subjects = [
    ...new Map(own.map((item) => [item.subjectId, item.subject])),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const subject = subjects.some(([key]) => key === subjectId)
    ? subjectId
    : "all";
  const shown = own.filter(
    (item) =>
      hasTitle(item, search) &&
      (subject === "all" || item.subjectId === subject),
  );
  const opened = own.find((item) => item.id === openId) ?? null;
  const error = viewed.error ?? materialsQuery.error;

  return (
    <div className="space-y-6">
      <PageHead
        title={title}
        facts={[hasNoChildren ? NO_CHILDREN : `${own.length} materi`]}
        isLoading={materialsQuery.isPending}
      >
        <ChildPicker {...viewed} />
      </PageHead>

      {own.length > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row">
          <Select value={subject} onValueChange={setSubjectId}>
            <SelectTrigger
              className="w-full sm:w-[250px]"
              aria-label="Mata pelajaran"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua mata pelajaran</SelectItem>
              {subjects.map(([key, name]) => (
                <SelectItem key={key} value={key}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchField value={search} onChange={setSearch} />
        </div>
      )}

      {error && (
        <p role="alert" className="text-destructive">
          {getErrorMessage(error, "Materi belum bisa dimuat.")}
        </p>
      )}

      {shown.length > 0 && (
        <ByMonth materials={shown}>
          {(material) => (
            <MaterialCard
              key={material.id}
              material={material}
              onView={() => setOpenId(material.id)}
            />
          )}
        </ByMonth>
      )}
      {materialsQuery.isSuccess && !hasNoChildren && shown.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          {own.length
            ? "Tidak ada materi yang cocok."
            : "Belum ada materi dari guru."}
        </p>
      )}

      <MaterialSheet
        material={opened}
        from={opened?.teacher}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}

/** Yang terbaru di atas, dikelompokkan per bulan. */
function ByMonth({
  materials,
  children,
}: {
  materials: MaterialSummary[];
  children: (material: MaterialSummary) => ReactNode;
}) {
  const months = new Map<string, MaterialSummary[]>();
  [...materials]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .forEach((material) => {
      const month = format(material.createdAt, "MMMM yyyy", { locale: id });
      months.set(month, [...(months.get(month) ?? []), material]);
    });
  return (
    <div className="space-y-7">
      {[...months].map(([month, items]) => (
        <section key={month}>
          <h2 className="list-title">{month}</h2>
          <List>{items.map(children)}</List>
        </section>
      ))}
    </div>
  );
}

interface MaterialCardProps {
  material: MaterialSummary;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

function MaterialCard({
  material,
  onView,
  onEdit,
  onDelete,
  showActions,
}: MaterialCardProps) {
  const files = material.attachments.length;
  return (
    <Row
      before={
        showActions && material.className ? (
          <ClassMark name={material.className} />
        ) : (
          <SubjectMark name={material.subject} />
        )
      }
      title={material.title}
      onOpen={onView}
      detail={[
        material.subject,
        showActions && (material.className || "semua kelas"),
        format(material.createdAt, "d MMMM", { locale: id }),
        files > 0 && `${files} lampiran`,
      ]}
    >
      {showActions && (
        <RowMenu
          about={material.title}
          actions={[
            onEdit && { label: "Ubah", onSelect: onEdit },
            onDelete && {
              label: "Hapus",
              onSelect: onDelete,
              danger: true,
              warning: "Berkas lampirannya ikut terhapus.",
            },
          ]}
        />
      )}
    </Row>
  );
}

type MaterialDraft = {
  title: string;
  description: string;
  classId: string | null;
  subjectId: string;
  teacherId: string;
};

type MaterialFormProps = {
  material: MaterialSummary | null;
  schedules: ScheduleSummary[];
  isAdmin: boolean;
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSave: (draft: MaterialDraft) => Promise<void>;
};

function MaterialForm({
  material,
  schedules,
  isAdmin,
  onSave,
  onClose,
}: MaterialFormProps & { onClose: () => void }) {
  const { isSaving, problem, setProblem, save } = useSave();
  const taught = classSubjects(schedules);
  // Materi yang pelajarannya sudah tidak ada di jadwal tetap di tempatnya.
  const own = material && {
    key: `${material.classId ?? ""} ${material.subjectId}`,
    label: [material.className || "Semua kelas", material.subject].join(", "),
    classId: material.classId ?? null,
    subjectId: material.subjectId,
    teacherId: material.teacherId,
  };
  const lessons = [
    ...(own && !taught.some((item) => item.key === own.key) ? [own] : []),
    ...taught,
  ];
  const [lessonKey, setLessonKey] = useState(
    own?.key ?? (lessons.length === 1 ? lessons[0].key : ""),
  );
  const [title, setTitle] = useState(material?.title ?? "");
  const [description, setDescription] = useState(material?.description ?? "");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const lesson = lessons.find((item) => item.key === lessonKey);
    if (!lesson || !title.trim()) {
      setProblem(
        lesson ? "Isi judul materinya." : "Pilih kelas dan mata pelajarannya.",
      );
      return;
    }
    const teacherId =
      own?.key === lesson.key ? own.teacherId : lesson.teacherId;
    if (!teacherId) {
      setProblem(
        "Pelajaran ini belum punya guru. Atur dulu gurunya di Jadwal.",
      );
      return;
    }
    void save(async () => {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        classId: lesson.classId,
        subjectId: lesson.subjectId,
        teacherId,
      });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="material-lesson">Kelas dan mata pelajaran</Label>
        <Select value={lessonKey} onValueChange={setLessonKey}>
          <SelectTrigger id="material-lesson">
            <SelectValue placeholder="Pilih kelas dan mata pelajaran" />
          </SelectTrigger>
          <SelectContent>
            {lessons.map((item) => (
              <SelectItem key={item.key} value={item.key}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {lessons.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Belum ada jadwal. Buat dulu jadwalnya."
              : "Belum ada jadwal mengajar, jadi belum ada kelas yang bisa dipilih."}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="material-title">Judul</Label>
        <Input
          id="material-title"
          autoComplete="off"
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="material-description">Isi (boleh kosong)</Label>
        <Textarea
          id="material-description"
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}

function MaterialFormDialog({
  open,
  onOpenChange,
  material,
  ...form
}: MaterialFormProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const shown = useFrozen(open, material);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{shown ? "Ubah materi" : "Tambah materi"}</DialogTitle>
          <DialogDescription>
            {shown
              ? "Perubahan langsung terlihat oleh siswa."
              : "Berkasnya bisa ditambahkan setelah materinya disimpan."}
          </DialogDescription>
        </DialogHeader>
        <MaterialForm
          {...form}
          material={shown}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Menambah satu berkas ke materi. Dibuat baru lagi setelah berkasnya masuk. */
function AttachmentForm({
  material,
  onChanged,
}: {
  material: MaterialSummary;
  onChanged: () => Promise<unknown>;
}) {
  const { toast } = useToast();
  const { isSaving, problem, save } = useSave(
    "Berkasnya belum tersimpan. Coba lagi.",
  );
  const [file, setFile] = useState<File | null>(null);
  const unfit = file ? getUploadProblem(file) : null;

  const upload = () =>
    save(async () => {
      if (!file) return;
      const intent = await createUploadIntent({
        materialId: material.id,
        fileName: file.name,
        fileType: getUploadMimeType(file.name) ?? "",
        sizeBytes: file.size,
        checksumSha256: await sha256Hex(file),
      });
      await uploadContentWithSignedUrl({
        uploadUrl: intent.uploadUrl,
        fileType: intent.fileType,
        data: file,
      });
      await confirmUploadIntent(intent.id);
      await addMaterialAttachment(material.id, { uploadIntentId: intent.id });
      toast({ title: "Lampiran ditambahkan" });
      await onChanged();
    });

  return (
    <section className="mt-6 border-t pt-5">
      <h3 className="font-semibold">Tambah lampiran</h3>
      <div className="mt-2">
        <FileInput
          id="material-attachment"
          file={file}
          accept={UPLOAD_ACCEPT}
          aria-label="Berkas lampiran"
          aria-describedby="material-attachment-hint"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </div>
      <p
        id="material-attachment-hint"
        aria-live="polite"
        className={`mt-2 text-sm ${unfit || problem ? "text-destructive" : "text-muted-foreground"}`}
      >
        {unfit || problem || UPLOAD_HINT}
      </p>
      <Button
        className="mt-3"
        onClick={upload}
        disabled={!file || Boolean(unfit) || isSaving}
      >
        {isSaving ? "Mengunggah..." : "Unggah"}
      </Button>
    </section>
  );
}

/** Isi satu materi. Yang boleh mengubah juga bisa menambah dan melepas berkas. */
function MaterialSheet({
  material,
  from,
  onClose,
  onChanged,
}: {
  /** Null selama tertutup. */
  material: MaterialSummary | null;
  from?: string;
  onClose: () => void;
  onChanged?: () => Promise<unknown>;
}) {
  const { toast } = useToast();
  const isOpen = material !== null;
  const shown = useFrozen(isOpen, material);
  const shownFrom = useFrozen(isOpen, from);

  const removeFile = async (fileId: string) => {
    if (!shown) return;
    try {
      await deleteMaterialAttachment(shown.id, fileId);
      toast({ title: "Lampiran dihapus" });
      await onChanged?.();
    } catch (problem) {
      toast({
        title: "Lampiran belum terhapus",
        description: getErrorMessage(problem),
        variant: "destructive",
      });
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        {shown && (
          <>
            <MaterialDetail
              material={shown}
              from={shownFrom ?? ""}
              onRemoveFile={onChanged && removeFile}
            />
            {onChanged && (
              <AttachmentForm
                key={`${shown.id}-${shown.attachments.length}`}
                material={shown}
                onChanged={onChanged}
              />
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** What a material holds: the text, then its files. */
function MaterialDetail({
  material,
  from,
  onRemoveFile,
}: {
  material: MaterialSummary;
  from: string;
  onRemoveFile?: (fileId: string) => void;
}) {
  return (
    <>
      <SheetHeader className="pr-10 text-left">
        <SheetTitle>{material.title}</SheetTitle>
        <SheetDescription className="text-base">
          {[
            material.subject,
            from,
            format(material.createdAt, "d MMMM yyyy", { locale: id }),
          ]
            .filter(Boolean)
            .join(", ")}
        </SheetDescription>
      </SheetHeader>
      {material.description && (
        <p className="mt-5 whitespace-pre-line">{material.description}</p>
      )}
      <section className="mt-6">
        <h3 className="font-display text-lg font-bold">Lampiran</h3>
        {material.attachments.length > 0 ? (
          <ul>
            {material.attachments.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-3 border-b py-3 last:border-0"
              >
                <span className="min-w-0 flex-1">
                  <b className="block break-words font-medium">{file.name}</b>
                  <span className="text-sm text-muted-foreground">
                    {file.hasFile ? file.size : "Berkas tidak tersedia"}
                  </span>
                </span>
                {file.hasFile && (
                  <Button asChild variant="outline" size="sm">
                    <a
                      href={materialFileUrl(material.id, file.id)}
                      download
                      aria-label={`Unduh ${file.name}`}
                    >
                      Unduh
                    </a>
                  </Button>
                )}
                {onRemoveFile && (
                  <RowMenu
                    about={file.name}
                    actions={[
                      {
                        label: "Hapus",
                        danger: true,
                        onSelect: () => onRemoveFile(file.id),
                      },
                    ]}
                  />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-muted-foreground">Belum ada lampiran.</p>
        )}
      </section>
    </>
  );
}
