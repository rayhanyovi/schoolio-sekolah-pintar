"use client";

import { formatDistanceToNow } from "date-fns";
import { id } from "date-fns/locale";
import { PersonMark } from "@/components/dash/marks";
import { Row } from "@/components/dash/List";
import type { ForumThreadSummary } from "@/lib/schemas";

interface ThreadCardProps {
  thread: ForumThreadSummary;
  onClick: () => void;
}

export function ThreadCard({ thread, onClick }: ThreadCardProps) {
  return (
    <Row
      before={<PersonMark name={thread.authorName} />}
      title={thread.title}
      onOpen={onClick}
      detail={[
        thread.subjectName,
        thread.authorName,
        formatDistanceToNow(thread.updatedAt, { addSuffix: true, locale: id }),
      ]}
      text={thread.content}
    >
      <span className="count">
        <b>
          {thread.replyCount > 0
            ? `${thread.replyCount} balasan`
            : "Belum dibalas"}
        </b>
        {thread.isPinned && "Disematkan"}
        {!thread.isPinned && thread.status === "RESOLVED" && "Terjawab"}
        {!thread.isPinned && thread.status === "LOCKED" && "Dikunci"}
      </span>
    </Row>
  );
}
