"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { Loader2, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { ErrorState, PageSkeleton } from "@/components/shared/states";
import { useAuth } from "@/hooks/use-auth";
import { useAvailability, useSaveAvailability } from "@/services/admin";
import { generateSlots, validateBlocks, WEEKDAYS } from "@/lib/scheduling";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AvailabilitySchedule } from "@/types";

/** Weekly availability calendar with configurable slot length (PRD §02 Week 2). */
export function AvailabilityEditor() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useAvailability(user?.doctorId);
  const save = useSaveAvailability();
  const [draft, setDraft] = useState<AvailabilitySchedule | null>(null);

  useEffect(() => {
    if (data) setDraft(structuredClone(data));
  }, [data]);

  const errors = useMemo(
    () => draft?.days.map((d) => (d.enabled ? validateBlocks(d.blocks) : null)) ?? [],
    [draft],
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(data);
  const preview = useMemo(() => {
    if (!draft) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(new Date(), i);
      return { date: d, slots: generateSlots(draft, d, [], new Date(0)) };
    });
  }, [draft]);

  if (isLoading || !draft)
    return error ? <ErrorState error={error} onRetry={() => refetch()} /> : <PageSkeleton />;

  const update = (fn: (s: AvailabilitySchedule) => void) =>
    setDraft((s) => {
      const next = structuredClone(s!);
      fn(next);
      return next;
    });

  const weeklyHours = draft.days
    .filter((d) => d.enabled)
    .reduce(
      (sum, d) => sum + d.blocks.reduce((s, b) => s + (toMin(b.end) - toMin(b.start)) / 60, 0),
      0,
    );

  return (
    <div>
      <PageHeader
        title="Availability calendar"
        actions={
          <>
            <Button
              variant="ghost"
              disabled={!dirty}
              onClick={() => setDraft(structuredClone(data!))}
            >
              <RotateCcw /> Discard
            </Button>
            <Button
              disabled={!dirty || errors.some(Boolean) || save.isPending}
              onClick={() => save.mutate(draft)}
            >
              {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save schedule
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <SectionCard
          title="Weekly schedule"
          description={`${weeklyHours.toFixed(1)} hours / week`}
          actions={
            <div className="flex items-center gap-2">
              <Label htmlFor="slot" className="text-muted-foreground text-xs">
                Slot length
              </Label>
              <Select
                value={String(draft.slotDurationMinutes)}
                onValueChange={(v) =>
                  update(
                    (s) =>
                      (s.slotDurationMinutes = Number(
                        v,
                      ) as AvailabilitySchedule["slotDurationMinutes"]),
                  )
                }
              >
                <SelectTrigger id="slot" className="h-8 w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 15, 20, 30, 45, 60].map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {m} minutes
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
          flush
        >
          <ul className="divide-y">
            {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
              const idx = draft.days.findIndex((d) => d.dayOfWeek === dow);
              const day = draft.days[idx]!;
              return (
                <li
                  key={dow}
                  className={cn(
                    "grid gap-3 px-4 py-3 sm:grid-cols-[150px_minmax(0,1fr)]",
                    !day.enabled && "bg-muted/30",
                  )}
                >
                  <label className="flex items-center gap-3">
                    <Switch
                      checked={day.enabled}
                      onCheckedChange={(v) => update((s) => (s.days[idx]!.enabled = v))}
                      aria-label={`${WEEKDAYS[dow]} enabled`}
                    />
                    <span
                      className={cn("text-sm font-medium", !day.enabled && "text-muted-foreground")}
                    >
                      {WEEKDAYS[dow]}
                    </span>
                  </label>
                  {day.enabled ? (
                    <div className="space-y-2">
                      {day.blocks.map((b, bi) => (
                        <div key={bi} className="flex items-center gap-2">
                          <Input
                            type="time"
                            value={b.start}
                            step={300}
                            className="w-32"
                            aria-label="Start time"
                            onChange={(e) =>
                              update((s) => (s.days[idx]!.blocks[bi]!.start = e.target.value))
                            }
                          />
                          <span className="text-muted-foreground">–</span>
                          <Input
                            type="time"
                            value={b.end}
                            step={300}
                            className="w-32"
                            aria-label="End time"
                            onChange={(e) =>
                              update((s) => (s.days[idx]!.blocks[bi]!.end = e.target.value))
                            }
                          />
                          <span className="text-muted-foreground hidden text-xs sm:inline">
                            {Math.max(
                              0,
                              Math.floor(
                                (toMin(b.end) - toMin(b.start)) / draft.slotDurationMinutes,
                              ),
                            )}{" "}
                            slots
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={day.blocks.length === 1}
                            onClick={() => update((s) => s.days[idx]!.blocks.splice(bi, 1))}
                            aria-label="Remove block"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      ))}
                      {errors[idx] && <p className="text-destructive text-xs">{errors[idx]}</p>}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="-ml-2"
                        onClick={() =>
                          update((s) => s.days[idx]!.blocks.push({ start: "15:00", end: "18:00" }))
                        }
                      >
                        <Plus /> Add block
                      </Button>
                    </div>
                  ) : (
                    <p className="text-muted-foreground self-center text-xs">Unavailable</p>
                  )}
                </li>
              );
            })}
          </ul>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Next 7 days preview" flush>
            <ul className="divide-y">
              {preview.map(({ date, slots }) => (
                <li
                  key={date.toISOString()}
                  className="flex items-center justify-between px-4 py-2 text-[13px]"
                >
                  <span>{format(date, "EEE dd MMM")}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {slots.length
                      ? `${slots.length} slots · ${formatTime(slots[0]!.start)}–${formatTime(slots[slots.length - 1]!.end)}`
                      : "Off"}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function toMin(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
