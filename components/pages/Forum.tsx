"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { List } from "@/components/dash/List";
import { PageHead } from "@/components/dash/PageHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, MessageSquare } from "lucide-react";
import { ThreadCard } from "@/components/forum/ThreadCard";
import { ThreadFormDialog } from "@/components/forum/ThreadFormDialog";
import { ThreadDetailSheet } from "@/components/forum/ThreadDetailSheet";
import { ThreadCardsSkeleton } from "@/components/dashboard/PageSkeletons";
import {
  createThread,
  listThreads,
  toggleThreadLock,
  toggleThreadPin,
} from "@/lib/handlers/forum";
import { listSubjects } from "@/lib/handlers/subjects";
import { ForumThreadSummary, SubjectSummary } from "@/lib/schemas";
import { useToast } from "@/hooks/use-toast";
import { useRoleContext } from "@/hooks/useRoleContext";

export default function Forum() {
  const { role, userId: currentUserId } = useRoleContext();
  const { toast } = useToast();
  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [selectedThread, setSelectedThread] =
    useState<ForumThreadSummary | null>(null);

  const canModerate = role === "ADMIN" || role === "TEACHER";
  const canPost = role !== "PARENT";

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [threadData, subjectData] = await Promise.all([
        listThreads(),
        listSubjects(),
      ]);
      setThreads(threadData);
      setSubjects(subjectData);
    } catch (error) {
      toast({
        title: "Gagal memuat forum",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredThreads = threads.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject =
      selectedSubject === "all" || t.subjectId === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  // Sort: pinned first, then by updatedAt
  const sortedThreads = useMemo(
    () =>
      [...filteredThreads].sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      }),
    [filteredThreads],
  );

  const resolvedCount = threads.filter((t) => t.status === "RESOLVED").length;

  const handleCreateThread = async (data: {
    title: string;
    content: string;
    subjectId: string;
  }) => {
    if (!currentUserId) {
      toast({
        title: "Tidak ada pengguna",
        description:
          "Tambahkan pengguna terlebih dahulu sebelum membuat diskusi.",
      });
      return;
    }
    try {
      const newThread = await createThread({
        title: data.title,
        content: data.content,
        subjectId: data.subjectId,
        authorId: currentUserId,
        authorRole:
          role === "TEACHER" || role === "ADMIN" ? "TEACHER" : "STUDENT",
      });
      setThreads((prev) => [newThread, ...prev]);
      toast({ title: "Berhasil", description: "Diskusi baru berhasil dibuat" });
    } catch (error) {
      toast({
        title: "Gagal membuat diskusi",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleThreadClick = (thread: ForumThreadSummary) => {
    setSelectedThread(thread);
    setDetailSheetOpen(true);
  };

  const handleTogglePin = async (id: string) => {
    try {
      await toggleThreadPin(id);
      await loadData();
      toast({ title: "Berhasil", description: "Status pin berhasil diubah" });
    } catch (error) {
      toast({
        title: "Gagal mengubah pin",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  const handleToggleLock = async (id: string) => {
    try {
      await toggleThreadLock(id);
      await loadData();
      toast({
        title: "Berhasil",
        description: "Status diskusi berhasil diubah",
      });
    } catch (error) {
      toast({
        title: "Gagal mengubah status",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  if (role === "PARENT") {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold text-muted-foreground">
            Akses Terbatas
          </h2>
          <p className="text-sm text-muted-foreground">
            Fitur forum hanya tersedia untuk Guru dan Siswa
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Forum"
        facts={[`${threads.length} diskusi`, `${resolvedCount} sudah terjawab`]}
        isLoading={isLoading}
      >
        {canPost && (
          <Button onClick={() => setFormDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Buat Diskusi
          </Button>
        )}
      </PageHead>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          aria-label="Cari diskusi"
          placeholder="Cari diskusi…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Filter by Subject */}
      <Tabs defaultValue="all" onValueChange={setSelectedSubject}>
        <TabsList>
          <TabsTrigger value="all">Semua</TabsTrigger>
          {subjects.slice(0, 6).map((subject) => (
            <TabsTrigger key={subject.id} value={subject.id}>
              {subject.name}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={selectedSubject} className="mt-6">
          {isLoading ? (
            <ThreadCardsSkeleton />
          ) : (
            sortedThreads.length > 0 && (
              <List>
                {sortedThreads.map((thread) => (
                  <ThreadCard
                    key={thread.id}
                    thread={thread}
                    onClick={() => handleThreadClick(thread)}
                  />
                ))}
              </List>
            )
          )}
          {!isLoading && sortedThreads.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">
              <MessageSquare className="mx-auto mb-4 h-12 w-12 opacity-50" />
              Tidak ada diskusi ditemukan
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <ThreadFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        onSubmit={handleCreateThread}
        subjects={subjects}
      />
      <ThreadDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        thread={selectedThread}
        canModerate={canModerate}
        onTogglePin={handleTogglePin}
        onToggleLock={handleToggleLock}
        currentUserId={currentUserId}
        currentUserRole={role === "ADMIN" ? "TEACHER" : role}
      />
    </div>
  );
}
