"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { Bell as BellIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  listNotifications,
  markAllNotificationsAsRead,
} from "@/lib/handlers/notifications";

/**
 * The newest notifications. The dot is there only when one is unread. The text
 * of a published mark is left out: it holds nothing but an internal id.
 */
export function Bell({ userId }: { userId: string }) {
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
  const unread = data?.filter((item) => !item.isRead).length ?? 0;

  return (
    <Popover>
      <PopoverTrigger
        className="round"
        aria-label={
          unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"
        }
      >
        <BellIcon aria-hidden="true" />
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
            {data.map((item) => (
              <li key={item.id} className={item.isRead ? undefined : "new"}>
                <b>
                  {item.title}
                  {!item.isRead && <span className="vh"> (belum dibaca)</span>}
                </b>
                {item.type !== "GRADE_PUBLISHED" && <span>{item.message}</span>}
                <time dateTime={item.createdAt.toISOString()}>
                  {formatDistanceToNow(item.createdAt, {
                    addSuffix: true,
                    locale: indonesian,
                  })}
                </time>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
