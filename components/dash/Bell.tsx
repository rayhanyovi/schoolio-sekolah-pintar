"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/handlers/notifications";
import type { Role } from "@/lib/constants";
import type { NotificationSummary } from "@/lib/schemas";
import { BellIcon } from "./icons";

/** The page a notification is about, or null when it says everything itself. */
const pageOf = ({ type, data }: NotificationSummary, role: Role) => {
  if (data?.reportCardId) return "/dashboard/report-cards";
  if (data?.threadId) return `/dashboard/forum?diskusi=${data.threadId}`;
  if (type === "ATTENDANCE_ALERT" || data?.sessionId) {
    return "/dashboard/attendance";
  }
  if (!data?.assignmentId) return null;
  if (role === "STUDENT") {
    return `/dashboard/assignments/${data.assignmentId}/work`;
  }
  if (role === "PARENT") {
    return type === "GRADE_PUBLISHED"
      ? "/dashboard/grades"
      : "/dashboard/assignments";
  }
  return `/dashboard/assignments/${data.assignmentId}`;
};

/**
 * The newest notifications. The dot is there only when one is unread. Older
 * notices of a mark hold nothing but an internal id, so their text is left out.
 */
export function Bell({ role, userId }: { role: Role; userId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();
  const queryKey = ["notifications", userId];
  const { data, isError } = useQuery({
    queryKey,
    queryFn: () => listNotifications({ pageSize: 20 }),
  });
  const readAll = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const readOne = useMutation({
    mutationFn: markNotificationAsRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const unread = data?.filter((item) => !item.isRead).length ?? 0;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        className="round"
        aria-label={
          unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"
        }
      >
        <BellIcon />
        {unread > 0 && <i />}
      </PopoverTrigger>
      <PopoverContent align="end" className="lp inbox">
        <div className="row">
          <h2>Notifikasi</h2>
          {unread > 0 && (
            <button
              type="button"
              className="plain"
              disabled={readAll.isPending}
              onClick={() => readAll.mutate()}
            >
              Tandai sudah dibaca
            </button>
          )}
        </div>
        {isError ? (
          <p>Notifikasi belum bisa dimuat.</p>
        ) : !data ? (
          <p>Sebentar...</p>
        ) : data.length === 0 ? (
          <p>Belum ada notifikasi.</p>
        ) : (
          <ul>
            {data.map((item) => {
              const href = pageOf(item, role);
              return (
                <li key={item.id} className={item.isRead ? undefined : "new"}>
                  <b>
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => {
                          if (!item.isRead) readOne.mutate(item.id);
                          setIsOpen(false);
                        }}
                      >
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                    {!item.isRead && (
                      <span className="vh"> (belum dibaca)</span>
                    )}
                  </b>
                  {!item.message.includes("untuk submission ") && (
                    <span>{item.message}</span>
                  )}
                  <time dateTime={item.createdAt.toISOString()}>
                    {formatDistanceToNow(item.createdAt, {
                      addSuffix: true,
                      locale: indonesian,
                    })}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
