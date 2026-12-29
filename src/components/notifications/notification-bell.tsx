"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PushToggle } from "@/components/notifications/push-toggle";
import { ScrollArea } from "@/components/ui/scroll-area";
import { createClient } from "@/lib/supabase/client";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { formatDateDisplay } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";

interface NotificationBellProps {
  initialNotifications: NotificationItem[];
}

export function NotificationBell({
  initialNotifications,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] =
    React.useState<NotificationItem[]>(initialNotifications);

  React.useEffect(() => {
    setItems(initialNotifications);
  }, [initialNotifications]);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("notifications-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => {
          getNotifications().then(setItems);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const unreadCount = items.filter((i) => !i.read_at).length;

  const handleClickItem = async (item: NotificationItem) => {
    if (!item.read_at) {
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n
        )
      );
      await markNotificationRead(item.id);
    }
    setOpen(false);
    router.push("/service");
  };

  const handleMarkAllRead = async () => {
    const res = await markAllNotificationsRead();
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setItems((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))
    );
    toast.success("All notifications marked as read");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Notifications</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="mr-1 h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="max-h-80">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No notifications yet.
            </div>
          ) : (
            <div className="divide-y">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickItem(item)}
                  className={cn(
                    "w-full text-left px-3 py-2.5 text-xs hover:bg-accent transition-colors",
                    !item.read_at && "bg-primary/5 dark:bg-primary/20"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "font-medium",
                        !item.read_at && "text-primary dark:text-ring"
                      )}
                    >
                      {item.title}
                    </span>
                    {!item.read_at && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </div>
                  {item.body && (
                    <p className="mt-0.5 text-muted-foreground line-clamp-2">
                      {item.body}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Due {formatDateDisplay(item.due_date)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
        <PushToggle />
      </PopoverContent>
    </Popover>
  );
}
