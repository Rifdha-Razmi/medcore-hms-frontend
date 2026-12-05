"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  CreditCard,
  FlaskConical,
  Package,
  Pill,
  Receipt,
  Siren,
  CalendarCheck,
  BellRing,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  useMarkAllRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/services/notifications";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationEvent } from "@/types";
import { ListSkeleton } from "@/components/shared/states";

export const EVENT_ICON: Record<NotificationEvent, { icon: typeof Bell; className: string }> = {
  APPOINTMENT_CONFIRMED: { icon: CalendarCheck, className: "bg-info/10 text-info" },
  APPOINTMENT_REMINDER: { icon: BellRing, className: "bg-info/10 text-info" },
  LAB_REPORT_APPROVED: { icon: FlaskConical, className: "bg-chart-4/10 text-chart-4" },
  PRESCRIPTION_READY: { icon: Pill, className: "bg-success/10 text-success" },
  INVOICE_GENERATED: { icon: Receipt, className: "bg-primary/10 text-primary" },
  PAYMENT_RECEIVED: { icon: CreditCard, className: "bg-success/10 text-success" },
  LOW_STOCK_ALERT: {
    icon: Package,
    className: "bg-warning/15 text-[oklch(0.5_0.12_65)] dark:text-warning",
  },
  EMERGENCY_APPOINTMENT: { icon: Siren, className: "bg-critical/10 text-critical" },
};

export function NotificationBell() {
  const { data, isLoading } = useNotifications({ limit: 8 });
  const { data: unread } = useNotifications({ unread: true, limit: 1 });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();
  const router = useRouter();
  const count = unread?.meta.total ?? 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications${count ? `, ${count} unread` : ""}`}
        >
          <Bell className="size-[18px]" />
          {count > 0 && (
            <span className="bg-critical absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold text-white tabular-nums dark:bg-red-700">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          <Button
            variant="ghost"
            size="sm"
            disabled={!count || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <div className="max-h-[380px] overflow-y-auto">
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : !data?.data.length ? (
            <p className="text-muted-foreground px-4 py-10 text-center text-sm">
              You&apos;re all caught up.
            </p>
          ) : (
            <ul className="divide-y">
              {data.data.map((n) => {
                const meta = EVENT_ICON[n.event];
                return (
                  <li key={n.id}>
                    <button
                      className={cn(
                        "hover:bg-muted/60 flex w-full gap-3 px-3 py-2.5 text-left transition-colors",
                        !n.read && "bg-primary/[0.04]",
                      )}
                      onClick={() => {
                        if (!n.read) markRead.mutate(n.id);
                        if (n.link) router.push(n.link);
                      }}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                          meta.className,
                        )}
                      >
                        <meta.icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-[13px] font-medium">{n.title}</span>
                          {!n.read && (
                            <span
                              className="bg-primary mt-1.5 size-2 shrink-0 rounded-full"
                              aria-label="Unread"
                            />
                          )}
                        </span>
                        <span className="text-muted-foreground line-clamp-2 text-xs">{n.body}</span>
                        <span className="text-muted-foreground/80 mt-0.5 block text-[11px]">
                          {formatRelative(n.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="border-t p-1.5">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link href="/notifications">View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
