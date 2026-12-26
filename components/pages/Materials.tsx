'use client';

import { useEffect, useMemo, useState } from "react";
import { ROLES } from "@/lib/constants";
import { useRoleContext } from "@/hooks/useRoleContext";
import { Card } from "@/components/ui/card";
import { List, Row, RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { BookOpen, Plus, Search, User } from "lucide-react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import {
  addMaterialAttachment,
  createMaterial,
  deleteMaterial,
  getMaterial,
  materialFileUrl,
  listMaterials,
  updateMaterial,
} from "@/lib/handlers/materials";
import {
  confirmUploadIntent,
  createUploadIntent,
  uploadContentWithSignedUrl,
} from "@/lib/handlers/uploads";
import { listSchedules } from "@/lib/handlers/schedules";
import { listSubjects } from "@/lib/handlers/subjects";
import { listParentChildren, listTeachers, listStudents } from "@/lib/handlers/users";
import { useToast } from "@/hooks/use-toast";
import {
  MaterialSummary,
  ScheduleSummary,
  SubjectSummary,
  UserSummary,
} from "@/lib/schemas";
import {
  getUploadMimeType,
  getUploadProblem,
  UPLOAD_ACCEPT,
  UPLOAD_HINT,
} from "@/lib/upload-rules";


export default function Materials() {
  const { role } = useRoleContext();

  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return <TeacherMaterialsView />;
  }

  if (role === ROLES.PARENT) {
    return (
      <StudentMaterialsView
        title="Materi Pembelajaran Anak"
        allowStudentSelect
      />
    );
  }

  return (
    <StudentMaterialsView
      title="Materi Pembelajaran"
      allowStudentSelect={false}
    />
  );
}

function TeacherMaterialsView() {
  const { toast } = useToast();
  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [teachers, setTeachers] = useState<UserSummary[]>([]);
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<MaterialSummary | null>(null);
  const [detailMaterial, setDetailMaterial] = useState<MaterialSummary | null>(null);
  const [selectedAttachmentFile, setSelectedAttachmentFile] = useState<File | null>(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const selectedSchedule = schedules.find((schedule) => schedule.id === selectedScheduleId);

  const loadMaterials = async (params?: { classId?: string; subjectId?: string; q?: string }) => {
    setIsLoading(true);
    try {
      const data = await listMaterials(params);
      setMaterials(data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const loadBase = async () => {
      setIsLoading(true);
      try {
        const [scheduleData, subjectData, teacherData] = await Promise.all([
          listSchedules(),
          listSubjects(),
          listTeachers(),
        ]);
        setSchedules(scheduleData);
        setSubjects(subjectData);
        setTeachers(teacherData);
      } finally {
        setIsLoading(false);
      }
    };
    loadBase();
  }, []);

  useEffect(() => {
    const params: { classId?: string; subjectId?: string; q?: string } = {};
    if (selectedSchedule && selectedScheduleId !== "all") {
      params.classId = selectedSchedule.classId;
      params.subjectId = selectedSchedule.subjectId;
    }
    if (searchQuery.trim()) {
      params.q = searchQuery.trim();
    }
    loadMaterials(params);
  }, [selectedScheduleId, searchQuery, selectedSchedule]);

  const handleEdit = (material: MaterialSummary) => {
    setEditingMaterial(material);
    setIsDialogOpen(true);
  };

  const handleDelete = async (materialId: string) => {
    try {
      await deleteMaterial(materialId);
      await loadMaterials();
      toast({ title: "Materi dihapus" });
    } catch (error) {
      toast({
        title: "Materi belum terhapus",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    }
  };

  const handleSaveMaterial = async (payload: {
    id?: string;
    title: string;
    description: string;
    classId?: string | null;
    subjectId: string;
    teacherId: string;
  }) => {
    if (payload.id) {
      await updateMaterial(payload.id, payload);
    } else {
      await createMaterial(payload);
    }
    setIsDialogOpen(false);
    setEditingMaterial(null);
    await loadMaterials();
  };

  useEffect(() => {
    if (!detailMaterial) {
      setSelectedAttachmentFile(null);
    }
  }, [detailMaterial]);

  const toSha256Hex = async (file: File) => {
    const payload = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", payload);
    return Array.from(new Uint8Array(digest))
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  };

  const attachmentProblem = selectedAttachmentFile
    ? getUploadProblem(selectedAttachmentFile)
    : null;

  const handleUploadAttachment = async () => {
    if (!detailMaterial || !selectedAttachmentFile || attachmentProblem) {
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const checksumSha256 = await toSha256Hex(selectedAttachmentFile);
      const fileType = getUploadMimeType(selectedAttachmentFile.name) ?? "";
      const intent = await createUploadIntent({
        materialId: detailMaterial.id,
        fileName: selectedAttachmentFile.name,
        fileType,
        sizeBytes: selectedAttachmentFile.size,
        checksumSha256,
      });
      await uploadContentWithSignedUrl({
        uploadUrl: intent.uploadUrl,
        fileType: intent.fileType,
        data: selectedAttachmentFile,
      });
      await confirmUploadIntent(intent.id);
      await addMaterialAttachment(detailMaterial.id, {
        uploadIntentId: intent.id,
      });

      const latestMaterial = await getMaterial(detailMaterial.id);
      setDetailMaterial(latestMaterial);
      setMaterials((prev) =>
        prev.map((item) => (item.id === latestMaterial.id ? latestMaterial : item))
      );
      setSelectedAttachmentFile(null);
      toast({
        title: "Lampiran ditambahkan",
        description: "Berkas sudah bisa diunduh siswa.",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Lampiran belum tersimpan. Coba lagi.";
      toast({
        title: "Gagal mengunggah",
        description: message,
      });
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHead title="Materi" facts={[`${materials.length} materi`, `${new Set(materials.map((item) => item.subjectId)).size} mata pelajaran`]} isLoading={isLoading}>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingMaterial(null)}>
              <Plus className="h-4 w-4 mr-2" />
              Tambah Materi
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingMaterial ? "Edit Materi" : "Tambah Materi Baru"}</DialogTitle>
              <DialogDescription>
                {editingMaterial
                  ? "Ubah informasi materi pembelajaran"
                  : "Isi informasi untuk materi baru"}
              </DialogDescription>
            </DialogHeader>
            <MaterialForm
              material={editingMaterial}
              schedules={schedules}
              subjects={subjects}
              teachers={teachers}
              onClose={() => {
                setIsDialogOpen(false);
                setEditingMaterial(null);
              }}
              onSave={handleSaveMaterial}
            />
          </DialogContent>
        </Dialog>
      </PageHead>

      <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}>
              <SelectTrigger className="w-full sm:w-[300px]" aria-label="Filter materi berdasarkan jadwal">
                <SelectValue placeholder="Filter berdasarkan jadwal..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jadwal</SelectItem>
                {schedules.map((schedule) => (
                  <SelectItem key={schedule.id} value={schedule.id}>
                    {schedule.className} - {schedule.subjectName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                aria-label="Cari materi"
                autoComplete="off"
                name="materials-search"
                placeholder="Cari materi…"
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

      {materials.length > 0 && <List>
        {materials.map((material) => (
          <MaterialCard
            key={material.id}
            material={material}
            onView={() => setDetailMaterial(material)}
            onEdit={() => handleEdit(material)}
            onDelete={() => handleDelete(material.id)}
            showActions
          />
        ))}
      </List>}

      {materials.length === 0 && (
        <Card className="border-dashed p-12">
          <div className="text-center text-muted-foreground">
            <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">Belum ada materi</p>
            <p className="text-sm">Tambahkan materi pertama untuk kelas ini</p>
          </div>
        </Card>
      )}

      <Sheet open={!!detailMaterial} onOpenChange={() => setDetailMaterial(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          {detailMaterial && (
            <>
              <MaterialDetail material={detailMaterial} from={detailMaterial.className} />
              <section className="mt-6 border-t pt-5">
                <Label htmlFor="material-attachment">Tambah lampiran</Label>
                <Input
                  // Kolom dikosongkan lagi setelah satu berkas berhasil masuk.
                  key={`${detailMaterial.id}-${detailMaterial.attachments.length}`}
                  id="material-attachment"
                  type="file"
                  name="material_attachment"
                  accept={UPLOAD_ACCEPT}
                  aria-describedby="material-attachment-hint"
                  className="mt-2"
                  onChange={(event) =>
                    setSelectedAttachmentFile(event.target.files?.[0] ?? null)
                  }
                />
                <p
                  id="material-attachment-hint"
                  aria-live="polite"
                  className={`mt-2 text-sm ${attachmentProblem ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {attachmentProblem ?? UPLOAD_HINT}
                </p>
                <Button
                  className="mt-3"
                  onClick={handleUploadAttachment}
                  disabled={!selectedAttachmentFile || Boolean(attachmentProblem) || isUploadingAttachment}
                >
                  {isUploadingAttachment ? "Mengunggah…" : "Unggah"}
                </Button>
              </section>
            </>
          )}
        </SheetContent>
      </Sheet>

      {isLoading && (
        <p aria-live="polite" className="inline-flex rounded-full border bg-background/70 px-4 py-2 text-sm text-muted-foreground">
          Memuat materi…
        </p>
      )}
    </div>
  );
}

type StudentMaterialsViewProps = {
  title: string;
  allowStudentSelect: boolean;
};

function StudentMaterialsView({
  title,
  allowStudentSelect,
}: StudentMaterialsViewProps) {
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [students, setStudents] = useState<UserSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [detailMaterial, setDetailMaterial] = useState<MaterialSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadBase = async () => {
      setIsLoading(true);
      try {
        const studentPromise = allowStudentSelect ? listParentChildren() : listStudents();
        const [materialData, subjectData, studentData] = await Promise.all([
          listMaterials(),
          listSubjects(),
          studentPromise,
        ]);
        setMaterials(materialData);
        setSubjects(subjectData);
        setStudents(studentData);
      } finally {
        setIsLoading(false);
      }
    };
    loadBase();
  }, [allowStudentSelect]);

  useEffect(() => {
    if (!students.length) {
      setSelectedStudentId("");
      return;
    }
    if (!selectedStudentId || !students.some((student) => student.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const selectedStudent = students.find((student) => student.id === selectedStudentId);
  const studentClassId = selectedStudent?.studentProfile?.classId ?? null;
  const showNoStudents = allowStudentSelect && !isLoading && students.length === 0;

  const filteredMaterials = useMemo(() => {
    if (allowStudentSelect && !selectedStudentId) return [];
    return materials.filter((material) => {
      const matchSubject =
        selectedSubjectId === "all" ||
        !selectedSubjectId ||
        material.subjectId === selectedSubjectId;
      const matchSearch =
        !searchQuery ||
        material.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchClass =
        !studentClassId || !material.classId || material.classId === studentClassId;
      return matchSubject && matchSearch && matchClass;
    });
  }, [materials, selectedSubjectId, searchQuery, studentClassId, allowStudentSelect, selectedStudentId]);

  return (
    <div className="space-y-6">
      <PageHead title={title} facts={[`${filteredMaterials.length} materi`]} isLoading={isLoading}>
        {allowStudentSelect && (
          <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
            <SelectTrigger className="w-full sm:w-[200px]" aria-label="Pilih siswa">
              <SelectValue placeholder="Pilih siswa..." />
            </SelectTrigger>
            <SelectContent>
              {students.map((student) => (
                <SelectItem key={student.id} value={student.id}>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {student.name}
                  </div>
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
        <Card className="border-dashed p-10">
          <div className="text-center text-muted-foreground">
            <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-lg font-medium">Belum ada siswa terhubung</p>
            <p className="text-sm">Tambahkan siswa terlebih dahulu untuk melihat materi.</p>
          </div>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
              <SelectTrigger className="w-full sm:w-[250px]" aria-label="Pilih mata pelajaran">
                <SelectValue placeholder="Pilih mata pelajaran..." />
              </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Mata Pelajaran</SelectItem>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name}
                </SelectItem>
              ))}
              {subjects.length === 0 && (
                <SelectItem value="none" disabled>
                  Belum ada mata pelajaran
                </SelectItem>
              )}
            </SelectContent>
          </Select>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
                aria-label="Cari materi"
                autoComplete="off"
                name="student-materials-search"
                placeholder="Cari materi…"
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

      {filteredMaterials.length > 0 && <List>
        {filteredMaterials.map((material) => (
          <MaterialCard
            key={material.id}
            material={material}
            onView={() => setDetailMaterial(material)}
          />
        ))}
      </List>}

      {!isLoading && !showNoStudents && filteredMaterials.length === 0 && (
        <Card className="border-dashed p-10">
          <div className="text-center text-muted-foreground">
            <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-lg font-medium">
              {searchQuery || selectedSubjectId !== "all"
                ? "Tidak ada materi sesuai filter"
                : "Belum ada materi"}
            </p>
            <p className="text-sm">
              {searchQuery || selectedSubjectId !== "all"
                ? "Coba ubah filter atau kata kunci pencarian."
                : "Materi akan muncul setelah guru menambahkan."}
            </p>
          </div>
        </Card>
      )}

      <Sheet open={!!detailMaterial} onOpenChange={() => setDetailMaterial(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          {detailMaterial && (
            <>
              <MaterialDetail material={detailMaterial} from={detailMaterial.teacher} />
            </>
          )}
        </SheetContent>
      </Sheet>

      {isLoading && (
        <p aria-live="polite" className="inline-flex rounded-full border bg-background/70 px-4 py-2 text-sm text-muted-foreground">
          Memuat materi…
        </p>
      )}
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

function MaterialCard({ material, onView, onEdit, onDelete, showActions }: MaterialCardProps) {
  const files = material.attachments.length;
  return (
    <Row
      title={material.title}
      onOpen={onView}
      detail={[
        material.subject,
        format(material.createdAt, "d MMMM yyyy", { locale: id }),
        files > 0 && `${files} lampiran`,
      ]}
      text={material.description}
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

type MaterialFormProps = {
  material?: MaterialSummary | null;
  schedules: ScheduleSummary[];
  subjects: SubjectSummary[];
  teachers: UserSummary[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    description: string;
    classId?: string | null;
    subjectId: string;
    teacherId: string;
  }) => void;
};

function MaterialForm({
  material,
  schedules,
  subjects,
  teachers,
  onClose,
  onSave,
}: MaterialFormProps) {
  const initialScheduleId =
    schedules.find(
      (schedule) =>
        schedule.classId === material?.classId &&
        schedule.subjectId === material?.subjectId
    )?.id ?? schedules[0]?.id ?? "";
  const [scheduleId, setScheduleId] = useState(initialScheduleId);
  const [title, setTitle] = useState(material?.title ?? "");
  const [description, setDescription] = useState(material?.description ?? "");

  useEffect(() => {
    setScheduleId(initialScheduleId);
  }, [initialScheduleId]);

  const selectedSchedule = schedules.find((schedule) => schedule.id === scheduleId);
  const fallbackTeacherId = teachers[0]?.id ?? material?.teacherId ?? "";
  const subjectId = selectedSchedule?.subjectId ?? material?.subjectId ?? subjects[0]?.id ?? "";
  const classId = selectedSchedule?.classId ?? material?.classId ?? null;
  const teacherId = selectedSchedule?.teacherId ?? material?.teacherId ?? fallbackTeacherId;

  const handleSubmit = () => {
    if (!subjectId || !teacherId) return;
    onSave({
      id: material?.id,
      title,
      description,
      classId,
      subjectId,
      teacherId,
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="schedule">Jadwal</Label>
        <Select value={scheduleId} onValueChange={setScheduleId}>
          <SelectTrigger id="schedule" aria-label="Pilih jadwal">
            <SelectValue placeholder="Pilih jadwal…" />
          </SelectTrigger>
          <SelectContent>
            {schedules.map((schedule) => (
              <SelectItem key={schedule.id} value={schedule.id}>
                {schedule.className} - {schedule.subjectName}
              </SelectItem>
            ))}
            {schedules.length === 0 && (
              <SelectItem value="none" disabled>
                Belum ada jadwal
              </SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">Judul Materi</Label>
        <Input
          id="title"
          name="title"
          autoComplete="off"
          placeholder="Masukkan judul materi…"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Deskripsi</Label>
        <Textarea
          id="description"
          name="description"
          autoComplete="off"
          placeholder="Jelaskan isi materi…"
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button onClick={handleSubmit} disabled={!subjectId || !teacherId}>
          {material ? "Simpan Perubahan" : "Tambah Materi"}
        </Button>
      </DialogFooter>
    </div>
  );
}

/** What a material holds: the text, then its files. */
function MaterialDetail({
  material,
  from,
}: {
  material: MaterialSummary;
  from: string;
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
