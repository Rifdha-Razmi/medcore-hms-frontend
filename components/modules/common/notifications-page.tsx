"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Bell, CheckCheck, Mail, MessageSquare, MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ListSkeleton } from "@/components/shared/states";
import { EVENT_ICON } from "@/components/layout/notification-bell";
import { useListParams } from "@/hooks/use-list-params";
import {
  useMarkAllRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/services/notifications";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

const CHANNEL_ICON = { EMAIL: Mail, SMS: MessageSquare, IN_APP: MonitorSmartphone };

export function NotificationsPage() {
  const router = useRouter();
  const defaults = useMemo(() => ({ filter: "all" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useNotifications({
    unread: params.filter === "unread" ? true : undefined,
    page,
    limit: 20,
  });
  const read = useMarkNotificationRead();
  const all = useMarkAllRead();
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Notifications"
        actions={
          <Button variant="outline" onClick={() => all.mutate()} disabled={all.isPending}>
            <CheckCheck /> Mark all read
          </Button>
        }
      />
      <FilterTabs
        className="mb-3 w-fit"
        value={params.filter}
        onChange={(filter) => set({ filter })}
        options={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread" },
        ]}
      />
      <Card className="overflow-hidden">
        {q.isLoading ? (
          <ListSkeleton />
        ) : q.data?.data.length ? (
          <>
            <ul className="divide-y">
              {q.data.data.map((n) => {
                const meta = EVENT_ICON[n.event];
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => {
                        if (!n.read) read.mutate(n.id);
                        if (n.link) router.push(n.link);
                      }}
                      className={cn(
                        "hover:bg-muted/50 flex w-full gap-3 px-4 py-3 text-left",
                        !n.read && "bg-primary/[0.04]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-full",
                          meta.className,
                        )}
                      >
                        <meta.icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">{n.title}</span>
                          <span
                            className="text-muted-foreground shrink-0 text-xs"
                            title={formatDateTime(n.createdAt)}
                          >
                            {formatRelative(n.createdAt)}
                          </span>
                        </span>
                        <span className="text-muted-foreground block text-[13px]">{n.body}</span>
                        <span className="mt-1 flex gap-2">
                          {n.channels.map((c) => {
                            const I = CHANNEL_ICON[c];
                            return (
                              <span
                                key={c}
                                className="text-muted-foreground inline-flex items-center gap-1 text-[11px]"
                              >
                                <I className="size-3" />{" "}
                                {c === "IN_APP" ? "In-app" : c === "SMS" ? "SMS" : "Email"}
                              </span>
                            );
                          })}
                        </span>
                      </span>
                      {!n.read && (
                        <span
                          className="bg-primary mt-2 size-2 shrink-0 rounded-full"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pagination meta={q.data.meta} onPageChange={(p) => set({ page: String(p) })} />
          </>
        ) : (
          <EmptyState icon={Bell} title="No notifications" />
        )}
      </Card>
    </div>
  );
}
