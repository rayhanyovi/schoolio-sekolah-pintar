"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Plus, Search } from "lucide-react";
import { RowMenu } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { ContentCardsSkeleton } from "@/components/dashboard/PageSkeletons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormFooter } from "@/components/ui/form-footer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useFrozen } from "@/hooks/use-frozen";
import { useSave } from "@/hooks/use-save";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import type { NoteVisibility } from "@/lib/constants";
import { listClasses } from "@/lib/handlers/classes";
import {
  createNote,
  deleteNote,
  listNotes,
  toggleNotePin,
  updateNote,
} from "@/lib/handlers/notes";
import { listSubjects } from "@/lib/handlers/subjects";
import type { NoteSummary } from "@/lib/schemas";
import { getErrorMessage } from "@/lib/utils";

const NOTE_COLORS = [
  { name: "Biru", value: "bg-blue-100 dark:bg-blue-900/30" },
  { name: "Hijau", value: "bg-green-100 dark:bg-green-900/30" },
  { name: "Kuning", value: "bg-yellow-100 dark:bg-yellow-900/30" },
  { name: "Merah", value: "bg-red-100 dark:bg-red-900/30" },
  { name: "Ungu", value: "bg-purple-100 dark:bg-purple-900/30" },
  { name: "Merah muda", value: "bg-pink-100 dark:bg-pink-900/30" },
];

type Tab = "my" | "class";
type Option = { id: string; name: string };

export default function Notes() {
  const { role, userId } = useRoleContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mayShare = role === "TEACHER" || role === "ADMIN";
  const isAllowed = mayShare || role === "STUDENT";

  const notesQuery = useQuery({
    queryKey: ["notes", userId],
    queryFn: () => listNotes(),
    enabled: isAllowed,
    staleTime: 0,
  });
  const subjectsQuery = useQuery({
    queryKey: ["subjects", userId],
    queryFn: () => listSubjects(),
  });
  const classesQuery = useQuery({
    queryKey: ["classes", userId],
    queryFn: () => listClasses(),
    enabled: mayShare,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("my");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<NoteSummary | null>(null);
  const shownEditing = useFrozen(isFormOpen, editing);

  const notes = notesQuery.data ?? [];
  const inTab = (tab: Tab) =>
    notes.filter((note) => (note.visibility === "CLASS") === (tab === "class"));
  const query = searchQuery.trim().toLowerCase();
  const shown = inTab(activeTab)
    .filter((note) => `${note.title} ${note.content}`.toLowerCase().includes(query))
    .sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) ||
        b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
  const reload = () =>
    queryClient.invalidateQueries({ queryKey: ["notes", userId] });

  const openForm = (note: NoteSummary | null) => {
    setEditing(note);
    setIsFormOpen(true);
  };

  const handleSave = async (draft: NoteDraft) => {
    if (editing) await updateNote(editing.id, draft);
    else await createNote(draft);
    toast({ title: editing ? "Catatan diperbarui" : "Catatan disimpan" });
    // Catatannya langsung kelihatan, di tab tempat ia disimpan.
    setActiveTab(draft.visibility === "CLASS" ? "class" : "my");
    if (!editing) setSearchQuery("");
    await reload();
  };

  const change = async (work: () => Promise<unknown>, failed: string) => {
    try {
      await work();
      await reload();
    } catch (error) {
      toast({
        title: failed,
        description: getErrorMessage(error),
        variant: "destructive",
      });
    }
  };

  if (!isAllowed) {
    return (
      <PageHead title="Catatan" facts={["Catatan hanya untuk guru dan siswa"]} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Catatan"
        facts={[
          `${inTab("my").length} catatan pribadi`,
          `${inTab("class").length} catatan kelas`,
        ]}
        isLoading={notesQuery.isPending}
      >
        <Button onClick={() => openForm(null)}>
          <Plus className="mr-2 h-4 w-4" />
          Buat catatan
        </Button>
      </PageHead>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Cari catatan"
          placeholder="Cari catatan"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="pl-10"
        />
      </div>

      <Tabs value={activeTab} onValueChange={(tab) => setActiveTab(tab as Tab)}>
        <TabsList>
          <TabsTrigger value="my">Catatan saya</TabsTrigger>
          <TabsTrigger value="class">Catatan kelas</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          {notesQuery.isPending ? (
            <ContentCardsSkeleton />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((note) => (
                <article key={note.id} className={`note ${note.color ?? ""}`}>
                  <header>
                    <h2>{note.title}</h2>
                    {note.authorId === userId && (
                      <RowMenu
                        about={note.title}
                        actions={[
                          {
                            label: note.isPinned ? "Lepas sematan" : "Sematkan",
                            onSelect: () =>
                              change(
                                () => toggleNotePin(note.id),
                                "Sematan belum berubah",
                              ),
                          },
                          { label: "Ubah", onSelect: () => openForm(note) },
                          {
                            label: "Hapus",
                            onSelect: () =>
                              change(async () => {
                                await deleteNote(note.id);
                                toast({ title: "Catatan dihapus" });
                              }, "Catatan belum terhapus"),
                            danger: true,
                          },
                        ]}
                      />
                    )}
                  </header>
                  <p>{note.content}</p>
                  <small>
                    {[
                      note.subjectName,
                      note.className,
                      note.authorId !== userId && note.authorName,
                      format(note.updatedAt, "d MMMM", { locale: id }),
                      note.isPinned && "disematkan",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </small>
                </article>
              ))}
            </div>
          )}
          {!notesQuery.isPending && shown.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              {notesQuery.isError
                ? getErrorMessage(notesQuery.error, "Catatan belum bisa dimuat.")
                : query && inTab(activeTab).length
                  ? "Tidak ada catatan yang cocok."
                  : activeTab === "my"
                    ? "Belum ada catatan pribadi."
                    : "Belum ada catatan kelas."}
            </p>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {shownEditing ? "Ubah catatan" : "Buat catatan"}
            </DialogTitle>
          </DialogHeader>
          <NoteForm
            note={shownEditing}
            startShared={activeTab === "class" && mayShare}
            subjects={subjectsQuery.data ?? []}
            classes={classesQuery.data ?? []}
            mayShare={mayShare}
            onSave={handleSave}
            onClose={() => setIsFormOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

type NoteDraft = {
  title: string;
  content: string;
  subjectId: string | null;
  classId: string | null;
  visibility: NoteVisibility;
  color: string;
};

const ONLY_ME = "me";
const NO_SUBJECT = "none";

function NoteForm({
  note,
  startShared,
  subjects,
  classes,
  mayShare,
  onSave,
  onClose,
}: {
  note: NoteSummary | null;
  /** Dibuka dari tab catatan kelas. */
  startShared: boolean;
  subjects: Option[];
  classes: Option[];
  mayShare: boolean;
  /** Gagal dengan alasannya kalau belum tersimpan. */
  onSave: (draft: NoteDraft) => Promise<void>;
  onClose: () => void;
}) {
  const { isSaving, problem, setProblem, save } = useSave();
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [subjectId, setSubjectId] = useState(note?.subjectId ?? NO_SUBJECT);
  /** ONLY_ME, id sebuah kelas, atau kosong kalau kelasnya belum dipilih. */
  const [reader, setReader] = useState(
    note
      ? note.visibility === "CLASS"
        ? (note.classId ?? "")
        : ONLY_ME
      : startShared
        ? ""
        : ONLY_ME,
  );
  const [color, setColor] = useState(note?.color || NOTE_COLORS[0].value);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !content.trim() || !reader) {
      setProblem(
        reader
          ? "Judul dan isi catatan wajib diisi."
          : "Pilih kelas yang bisa membacanya.",
      );
      return;
    }
    void save(async () => {
      await onSave({
        title: title.trim(),
        content: content.trim(),
        subjectId: subjectId === NO_SUBJECT ? null : subjectId,
        classId: reader === ONLY_ME ? null : reader,
        visibility: reader === ONLY_ME ? "PRIVATE" : "CLASS",
        color,
      });
      onClose();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="note-title">Judul</Label>
        <Input
          id="note-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="note-content">Isi</Label>
        <Textarea
          id="note-content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          rows={6}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="note-subject">Mata pelajaran</Label>
          <Select value={subjectId} onValueChange={setSubjectId}>
            <SelectTrigger id="note-subject">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SUBJECT}>Tanpa mata pelajaran</SelectItem>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {mayShare && (
          <div className="space-y-2">
            <Label htmlFor="note-reader">Yang bisa membaca</Label>
            <Select value={reader} onValueChange={setReader}>
              <SelectTrigger id="note-reader">
                <SelectValue placeholder="Pilih kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ONLY_ME}>Hanya saya</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    Kelas {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Warna</legend>
        <div className="flex gap-2">
          {NOTE_COLORS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-label={item.name}
              aria-pressed={color === item.value}
              className={`h-9 w-9 rounded-full ${item.value} ${color === item.value ? "ring-2 ring-primary ring-offset-2" : ""}`}
              onClick={() => setColor(item.value)}
            />
          ))}
        </div>
      </fieldset>
      <FormFooter problem={problem} isSaving={isSaving} onCancel={onClose} />
    </form>
  );
}
