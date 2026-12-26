'use client';

import { useCallback, useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle } from "lucide-react";
import { createReply, listReplies } from "@/lib/handlers/forum";
import { ForumReplySummary, ForumThreadSummary } from "@/lib/schemas";
import { THREAD_STATUS, ThreadStatus } from "@/lib/constants";
import { formatDistanceToNow } from "date-fns";
import { id } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

interface ThreadDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thread: ForumThreadSummary | null;
  canModerate: boolean;
  onTogglePin: (id: string) => void;
  onToggleLock: (id: string) => void;
  currentUserId?: string;
  currentUserRole?: string;
}

export function ThreadDetailSheet({ 
  open, 
  onOpenChange, 
  thread, 
  canModerate,
  onTogglePin,
  onToggleLock,
  currentUserId,
  currentUserRole,
}: ThreadDetailSheetProps) {
  const { toast } = useToast();
  const [replies, setReplies] = useState<ForumReplySummary[]>([]);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);
  const [newReply, setNewReply] = useState("");

  const loadReplies = useCallback(async () => {
    if (!thread?.id) return;
    try {
      setIsLoadingReplies(true);
      const data = await listReplies(thread.id);
      setReplies(data);
    } catch (error) {
      toast({
        title: "Gagal memuat balasan",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    } finally {
      setIsLoadingReplies(false);
    }
  }, [thread?.id, toast]);

  useEffect(() => {
    if (open && thread?.id) {
      loadReplies();
    }
  }, [loadReplies, open, thread?.id]);

  const handleSubmitReply = async () => {
    if (!newReply.trim()) return;
    if (!thread?.id) return;
    if (!currentUserId) {
      toast({
        title: "Tidak ada pengguna",
        description: "Tambahkan pengguna terlebih dahulu sebelum membalas.",
      });
      return;
    }

    try {
      await createReply(thread.id, {
        content: newReply,
        authorId: currentUserId,
        authorRole: currentUserRole ?? "STUDENT",
      });
      setNewReply("");
      await loadReplies();
      toast({ title: "Berhasil", description: "Balasan berhasil dikirim" });
    } catch (error) {
      toast({
        title: "Gagal mengirim balasan",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
      });
    }
  };

  if (!thread) return null;

  const threadReplies = replies.filter((r) => r.threadId === thread.id);
  const isLocked = thread.status === "LOCKED";

  const about = (post: { authorName: string; authorRole: string; createdAt: Date; upvotes: number }) =>
    [
      post.authorRole === "TEACHER" ? "Guru" : null,
      formatDistanceToNow(post.createdAt, { addSuffix: true, locale: id }),
      post.upvotes > 0 ? `${post.upvotes} suka` : null,
    ]
      .filter(Boolean)
      .join(", ");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="pr-10 text-left">
          <SheetTitle>{thread.title}</SheetTitle>
          <p className="text-muted-foreground">
            {[
              thread.subjectName,
              THREAD_STATUS[thread.status as ThreadStatus].toLowerCase(),
              thread.isPinned ? "disematkan" : null,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </SheetHeader>

        <article className="mt-6">
          <p>
            <b className="font-semibold">{thread.authorName}</b>{" "}
            <span className="text-sm text-muted-foreground">
              {about(thread)}
            </span>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{thread.content}</p>
        </article>

        {canModerate && (
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onTogglePin(thread.id)}
            >
              {thread.isPinned ? "Lepas sematan" : "Sematkan"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleLock(thread.id)}
            >
              {isLocked ? "Buka kunci" : "Kunci diskusi"}
            </Button>
          </div>
        )}

        <section className="mt-6 border-t pt-5">
          <h3 className="font-display text-lg font-bold">
            {threadReplies.length > 0
              ? `${threadReplies.length} balasan`
              : "Balasan"}
          </h3>
          {isLoadingReplies ? (
            <p className="py-4 text-muted-foreground" aria-live="polite">
              Memuat balasan…
            </p>
          ) : threadReplies.length > 0 ? (
            threadReplies.map((reply) => (
              <article key={reply.id} className="border-b py-4 last:border-0">
                <p>
                  <b className="font-semibold">{reply.authorName}</b>{" "}
                  <span className="text-sm text-muted-foreground">
                    {about(reply)}
                  </span>
                </p>
                <p className="mt-1 whitespace-pre-wrap">{reply.content}</p>
                {reply.isAcceptedAnswer && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#2f6b4c]">
                    <CheckCircle className="h-4 w-4" />
                    Jawaban terbaik
                  </p>
                )}
              </article>
            ))
          ) : (
            <p className="py-4 text-muted-foreground">Belum ada balasan.</p>
          )}
        </section>

        {isLocked ? (
          <p className="mt-4 text-muted-foreground">
            Diskusi ini sudah dikunci.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <Textarea
              name="reply"
              aria-label="Balasan"
              value={newReply}
              onChange={(e) => setNewReply(e.target.value)}
              placeholder="Tulis balasan…"
              rows={3}
            />
            <Button onClick={handleSubmitReply} disabled={!newReply.trim()}>
              Kirim balasan
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
