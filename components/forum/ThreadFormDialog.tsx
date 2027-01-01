"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFrozen } from "@/hooks/use-frozen";
import type {
  ClassSummary,
  ForumThreadSummary,
  SubjectSummary,
} from "@/lib/schemas";

export type ThreadDraft = {
  title: string;
  content: string;
  subjectId: string;
  classId: string | null;
};

type Props = {
  /** The thread being changed, or null for a new one. */
  thread: ForumThreadSummary | null;
  subjects: SubjectSummary[];
  /** Classes a new thread can be limited to. Empty hides the choice. */
  classes: ClassSummary[];
  /** Resolves to true once it is saved. */
  onSubmit: (draft: ThreadDraft) => Promise<boolean>;
  onClose: () => void;
};

export function ThreadFormDialog({
  open,
  thread,
  ...props
}: Props & { open: boolean }) {
  const shown = useFrozen(open, thread);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && props.onClose()}>
      <DialogContent className="sm:max-w-lg">
        <ThreadForm {...props} thread={shown} />
      </DialogContent>
    </Dialog>
  );
}

function ThreadForm({ thread, subjects, classes, onSubmit, onClose }: Props) {
  const [draft, setDraft] = useState<ThreadDraft>({
    title: thread?.title ?? "",
    content: thread?.content ?? "",
    subjectId: thread?.subjectId ?? "",
    classId: thread?.classId ?? null,
  });
  const [isSaving, setIsSaving] = useState(false);
  const isReady =
    draft.title.trim() && draft.content.trim() && draft.subjectId;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isReady || isSaving) return;
    setIsSaving(true);
    const isSaved = await onSubmit(draft);
    setIsSaving(false);
    if (isSaved) onClose();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{thread ? "Ubah diskusi" : "Mulai diskusi"}</DialogTitle>
        <DialogDescription>
          {thread
            ? "Perubahan langsung terlihat oleh semua yang ikut."
            : "Tulis satu pertanyaan supaya gampang dijawab."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={send} className="space-y-4">
        {!thread && (
          <div className="space-y-2">
            <Label htmlFor="thread-subject">Mata pelajaran</Label>
            <Select
              value={draft.subjectId}
              onValueChange={(subjectId) => setDraft({ ...draft, subjectId })}
            >
              <SelectTrigger id="thread-subject">
                <SelectValue placeholder="Pilih mata pelajaran" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((subject) => (
                  <SelectItem key={subject.id} value={subject.id}>
                    {subject.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {!thread && classes.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="thread-class">Siapa yang bisa melihat</Label>
            <Select
              value={draft.classId ?? "all"}
              onValueChange={(value) =>
                setDraft({ ...draft, classId: value === "all" ? null : value })
              }
            >
              <SelectTrigger id="thread-class">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="thread-title">Judul</Label>
          <Input
            id="thread-title"
            value={draft.title}
            maxLength={200}
            onChange={(event) =>
              setDraft({ ...draft, title: event.target.value })
            }
            placeholder="Contoh: Kenapa nilai sin 90° sama dengan 1?"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="thread-content">Isi</Label>
          <Textarea
            id="thread-content"
            value={draft.content}
            maxLength={10000}
            onChange={(event) =>
              setDraft({ ...draft, content: event.target.value })
            }
            placeholder="Ceritakan yang sudah dicoba dan di mana bingungnya"
            rows={5}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={!isReady || isSaving}>
            {thread ? "Simpan" : "Kirim"}
          </Button>
        </div>
      </form>
    </>
  );
}
