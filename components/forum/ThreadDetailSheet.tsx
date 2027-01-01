"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { CheckCircle, ThumbsUp } from "lucide-react";
import { PersonMark } from "@/components/dash/marks";
import { RowMenu } from "@/components/dash/List";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useFrozen } from "@/hooks/use-frozen";
import { useToast } from "@/hooks/use-toast";
import { THREAD_STATUS, type ThreadStatus } from "@/lib/constants";
import {
  createReply,
  deleteReply,
  deleteThread,
  listReplies,
  toggleThreadLock,
  toggleThreadPin,
  updateReply,
  upvoteReply,
  upvoteThread,
} from "@/lib/handlers/forum";
import type { ForumReplySummary, ForumThreadSummary } from "@/lib/schemas";

type Post = Pick<
  ForumThreadSummary,
  "authorName" | "authorRole" | "createdAt" | "upvotes" | "upvoted"
>;

function Byline({ post }: { post: Post }) {
  return (
    <div className="flex items-center gap-3">
      <PersonMark name={post.authorName} />
      <p>
        <b className="block font-semibold">{post.authorName}</b>
        <span className="text-sm text-muted-foreground">
          {[
            post.authorRole === "TEACHER" && "Guru",
            post.authorRole === "ADMIN" && "Admin",
            formatDistanceToNow(post.createdAt, {
              addSuffix: true,
              locale: indonesian,
            }),
          ]
            .filter(Boolean)
            .join(", ")}
        </span>
      </p>
    </div>
  );
}

function Like({ post, onToggle }: { post: Post; onToggle: () => void }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={post.upvoted}
      className={
        post.upvoted ? "-ml-3 font-semibold" : "-ml-3 text-muted-foreground"
      }
      onClick={onToggle}
    >
      <ThumbsUp
        aria-hidden
        className="mr-2 h-4 w-4"
        fill={post.upvoted ? "currentColor" : "none"}
      />
      {post.upvoted ? "Disukai" : "Suka"}
      {post.upvotes > 0 && ` (${post.upvotes})`}
    </Button>
  );
}

export function ThreadDetailSheet({
  thread: current,
  canModerate,
  userId,
  onEdit,
  onChanged,
  onClose,
}: {
  /** Null keeps the sheet closed. */
  thread: ForumThreadSummary | null;
  canModerate: boolean;
  userId?: string;
  onEdit: () => void;
  /** Something changed that the list also shows. */
  onChanged: () => Promise<unknown>;
  onClose: () => void;
}) {
  const isOpen = current !== null;
  const thread = useFrozen(isOpen, current);
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {thread && (
          <Thread
            key={thread.id}
            thread={thread}
            canModerate={canModerate}
            userId={userId}
            onEdit={onEdit}
            onChanged={onChanged}
            onClose={onClose}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Thread({
  thread,
  canModerate,
  userId,
  onEdit,
  onChanged,
  onClose,
}: {
  thread: ForumThreadSummary;
  canModerate: boolean;
  userId?: string;
  onEdit: () => void;
  onChanged: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const {
    data: replies,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["replies", thread.id],
    queryFn: () => listReplies(thread.id),
  });
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(
    null,
  );
  const [isBusy, setIsBusy] = useState(false);

  const isLocked = thread.status === "LOCKED";
  const isAsker = thread.authorId === userId;
  const canWrite = !isLocked || canModerate;

  /** Runs one change, then shows it here and in the list behind. */
  const change = async (work: () => Promise<unknown>, done?: string) => {
    if (isBusy) return false;
    setIsBusy(true);
    try {
      await work();
      await Promise.all([refetch(), onChanged()]);
      if (done) toast({ title: done });
      return true;
    } catch (error) {
      toast({
        title: "Belum berhasil",
        description:
          error instanceof Error ? error.message : "Coba lagi sebentar lagi.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const replyActions = (reply: ForumReplySummary) => [
    canWrite &&
      (isAsker || canModerate) && {
        label: reply.isAcceptedAnswer
          ? "Batalkan jawaban terbaik"
          : "Pilih jadi jawaban terbaik",
        onSelect: () =>
          void change(() =>
            updateReply(reply.id, {
              isAcceptedAnswer: !reply.isAcceptedAnswer,
            }),
          ),
      },
    canWrite &&
      reply.authorId === userId && {
        label: "Ubah",
        onSelect: () => setEditing({ id: reply.id, text: reply.content }),
      },
    canWrite &&
      (reply.authorId === userId || canModerate) && {
        label: "Hapus",
        danger: true,
        onSelect: () =>
          void change(() => deleteReply(reply.id), "Balasan dihapus"),
      },
  ];

  return (
    <>
      <SheetHeader className="pr-10 text-left">
        <SheetTitle>{thread.title}</SheetTitle>
        <SheetDescription className="text-base">
          {[
            thread.subjectName,
            thread.className && `khusus ${thread.className}`,
            THREAD_STATUS[thread.status as ThreadStatus].toLowerCase(),
            thread.isPinned && "disematkan",
          ]
            .filter(Boolean)
            .join(", ")}
        </SheetDescription>
      </SheetHeader>

      <article className="mt-6">
        <div className="flex items-start justify-between gap-3">
          <Byline post={thread} />
          <RowMenu
            about="diskusi ini"
            actions={[
              isAsker && canWrite && { label: "Ubah", onSelect: onEdit },
              canModerate && {
                label: thread.isPinned ? "Lepas sematan" : "Sematkan di atas",
                onSelect: () => void change(() => toggleThreadPin(thread.id)),
              },
              canModerate && {
                label: isLocked ? "Buka kunci" : "Kunci diskusi",
                onSelect: () => void change(() => toggleThreadLock(thread.id)),
              },
              (isAsker || canModerate) && {
                label: "Hapus",
                danger: true,
                warning: thread.replyCount
                  ? "Semua balasannya ikut terhapus."
                  : undefined,
                onSelect: async () => {
                  try {
                    await deleteThread(thread.id);
                    onClose();
                    toast({ title: "Diskusi dihapus" });
                    await onChanged();
                  } catch (error) {
                    toast({
                      title: "Diskusi belum terhapus",
                      description:
                        error instanceof Error ? error.message : undefined,
                      variant: "destructive",
                    });
                  }
                },
              },
            ]}
          />
        </div>
        <p className="mt-3 whitespace-pre-wrap break-words">{thread.content}</p>
        <Like
          post={thread}
          onToggle={() => void change(() => upvoteThread(thread.id))}
        />
      </article>

      <section className="mt-6 border-t pt-5">
        <h3 className="font-display text-lg font-bold">
          {replies?.length ? `${replies.length} balasan` : "Balasan"}
        </h3>
        {isError ? (
          <div className="py-4">
            <p className="mb-3">Balasan belum bisa dimuat.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : !replies ? (
          <p className="py-4 text-muted-foreground" aria-live="polite">
            Memuat balasan...
          </p>
        ) : replies.length === 0 ? (
          <p className="py-4 text-muted-foreground">Belum ada balasan.</p>
        ) : (
          replies.map((reply) => (
            <article key={reply.id} className="border-b py-4 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <Byline post={reply} />
                <RowMenu
                  about={`balasan ${reply.authorName}`}
                  actions={replyActions(reply)}
                />
              </div>
              {editing?.id === reply.id ? (
                <form
                  className="mt-2 space-y-3"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const saved = await change(() =>
                      updateReply(reply.id, { content: editing.text }),
                    );
                    if (saved) setEditing(null);
                  }}
                >
                  <Textarea
                    aria-label="Ubah balasan"
                    autoFocus
                    rows={3}
                    maxLength={10000}
                    value={editing.text}
                    onChange={(event) =>
                      setEditing({ id: reply.id, text: event.target.value })
                    }
                  />
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!editing.text.trim() || isBusy}
                    >
                      Simpan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditing(null)}
                    >
                      Batal
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="mt-3 whitespace-pre-wrap break-words">
                  {reply.content}
                </p>
              )}
              {reply.isAcceptedAnswer && (
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#2f6b4c]">
                  <CheckCircle className="h-4 w-4" aria-hidden />
                  Jawaban terbaik
                </p>
              )}
              <Like
                post={reply}
                onToggle={() => void change(() => upvoteReply(reply.id))}
              />
            </article>
          ))
        )}
      </section>

      {isLocked && (
        <p className="mt-4 text-muted-foreground">
          {canModerate
            ? "Diskusi ini dikunci. Hanya guru yang masih bisa membalas."
            : "Diskusi ini sudah dikunci."}
        </p>
      )}
      {canWrite && (
        <form
          className="mt-4 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const sent = await change(() =>
              createReply(thread.id, { content: draft }),
            );
            if (sent) setDraft("");
          }}
        >
          <Textarea
            aria-label="Balasan"
            value={draft}
            maxLength={10000}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Tulis balasan"
            rows={3}
          />
          <Button type="submit" disabled={!draft.trim() || isBusy}>
            Kirim balasan
          </Button>
        </form>
      )}
    </>
  );
}
