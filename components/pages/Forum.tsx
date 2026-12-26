"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { ThreadCardsSkeleton } from "@/components/dashboard/PageSkeletons";
import { ThreadCard } from "@/components/forum/ThreadCard";
import { ThreadDetailSheet } from "@/components/forum/ThreadDetailSheet";
import {
  type ThreadDraft,
  ThreadFormDialog,
} from "@/components/forum/ThreadFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";
import { ROLES } from "@/lib/constants";
import { listClasses } from "@/lib/handlers/classes";
import { createThread, listThreads, updateThread } from "@/lib/handlers/forum";
import { listSubjects } from "@/lib/handlers/subjects";

export default function Forum() {
  const { role, userId } = useRoleContext();
  const { toast } = useToast();
  const router = useRouter();
  // The open thread lives in the address, so a notification can link to it.
  const openId = useSearchParams().get("diskusi");
  const [search, setSearch] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [form, setForm] = useState<"new" | "edit" | null>(null);

  const canModerate = role === ROLES.ADMIN || role === ROLES.TEACHER;
  const isAllowed = role !== ROLES.PARENT;

  const threads = useQuery({
    queryKey: ["threads", userId],
    queryFn: () => listThreads(),
    enabled: isAllowed,
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects", userId],
    queryFn: () => listSubjects(),
    enabled: isAllowed,
  });
  const { data: classes = [] } = useQuery({
    queryKey: ["classes", userId],
    queryFn: () => listClasses(),
    enabled: canModerate,
  });

  const all = threads.data ?? [];
  const words = search.trim().toLowerCase();
  const shown = all.filter(
    (thread) =>
      (subjectId === "all" || thread.subjectId === subjectId) &&
      `${thread.title}\n${thread.content}`.toLowerCase().includes(words),
  );
  const open = all.find((thread) => thread.id === openId) ?? null;
  const used = new Set(all.map((thread) => thread.subjectId));

  const show = (id: string | null) =>
    router.replace(id ? `/dashboard/forum?diskusi=${id}` : "/dashboard/forum", {
      scroll: false,
    });

  const save = async (draft: ThreadDraft) => {
    try {
      if (form === "edit" && open) {
        await updateThread(open.id, {
          title: draft.title,
          content: draft.content,
        });
      } else {
        await createThread(draft);
      }
      await threads.refetch();
      toast({ title: form === "edit" ? "Diskusi diperbarui" : "Diskusi terkirim" });
      return true;
    } catch (error) {
      toast({
        title: "Diskusi belum tersimpan",
        description:
          error instanceof Error ? error.message : "Coba lagi sebentar lagi.",
        variant: "destructive",
      });
      return false;
    }
  };

  if (!isAllowed) {
    return (
      <PageHead title="Forum" facts={["Forum hanya untuk guru dan siswa"]} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Forum"
        facts={[
          `${all.length} diskusi`,
          `${all.filter((thread) => thread.status === "RESOLVED").length} sudah terjawab`,
        ]}
        isLoading={threads.isPending}
      >
        <Button onClick={() => setForm("new")}>Mulai diskusi</Button>
      </PageHead>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Cari diskusi"
            placeholder="Cari diskusi"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger aria-label="Mata pelajaran" className="sm:w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua mata pelajaran</SelectItem>
            {subjects
              .filter((subject) => used.has(subject.id))
              .map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>

      {openId && !open && threads.isSuccess && !threads.isFetching && (
        <p role="status">
          Diskusi yang kamu buka sudah dihapus atau bukan untuk kelasmu.
        </p>
      )}

      {threads.isError ? (
        <div>
          <p className="mb-3">Forum belum bisa dimuat.</p>
          <Button variant="outline" onClick={() => threads.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : threads.isPending ? (
        <ThreadCardsSkeleton />
      ) : shown.length > 0 ? (
        <List>
          {shown.map((thread) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              onClick={() => show(thread.id)}
            />
          ))}
        </List>
      ) : (
        <p className="text-muted-foreground">
          {all.length > 0
            ? "Tidak ada diskusi yang cocok."
            : "Belum ada diskusi. Mulai yang pertama."}
        </p>
      )}

      <ThreadDetailSheet
        thread={open}
        canModerate={canModerate}
        userId={userId}
        onEdit={() => setForm("edit")}
        onChanged={() => threads.refetch()}
        onClose={() => show(null)}
      />
      <ThreadFormDialog
        open={form !== null}
        thread={form === "edit" ? open : null}
        subjects={subjects}
        classes={classes}
        onSubmit={save}
        onClose={() => setForm(null)}
      />
    </div>
  );
}
