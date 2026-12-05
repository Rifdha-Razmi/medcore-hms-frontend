"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FlaskConical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormField, FormMessage, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { TextareaField } from "@/components/shared/form-fields";
import { labOrderSchema, type LabOrderInput } from "@/lib/validators/clinical";
import { useCreateLabOrder, useLabTests } from "@/services/orders";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export function LabOrderForm({
  medicalRecordId,
  onCreated,
}: {
  medicalRecordId: string;
  onCreated?: () => void;
}) {
  const { data: tests, isLoading } = useLabTests();
  const [filter, setFilter] = useState("");
  const create = useCreateLabOrder();
  const form = useForm<LabOrderInput>({
    resolver: zodResolver(labOrderSchema),
    defaultValues: { testIds: [], priority: "ROUTINE", clinicalNotes: "" },
  });
  const selected = useWatch({ control: form.control, name: "testIds" });
  const total = (tests ?? [])
    .filter((t) => selected.includes(t.id))
    .reduce((s, t) => s + t.price, 0);
  const visible = (tests ?? []).filter(
    (t) =>
      !filter || `${t.name} ${t.code} ${t.category}`.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((v) =>
          create.mutate(
            { medicalRecordId, ...v },
            {
              onSuccess: () => {
                form.reset();
                onCreated?.();
              },
            },
          ),
        )}
      >
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter tests…"
          aria-label="Filter tests"
        />
        <FormField
          control={form.control}
          name="testIds"
          render={({ field }) => (
            <FormItem>
              <div className="grid max-h-72 gap-1.5 overflow-y-auto rounded-md border p-1.5 sm:grid-cols-2">
                {isLoading && (
                  <p className="text-muted-foreground p-2 text-xs">Loading catalogue…</p>
                )}
                {visible.map((t) => {
                  const checked = field.value.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={cn(
                        "hover:bg-muted/60 flex cursor-pointer items-start gap-2.5 rounded-md p-2 transition-colors",
                        checked && "bg-primary/[0.06]",
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) =>
                          field.onChange(
                            v ? [...field.value, t.id] : field.value.filter((x) => x !== t.id),
                          )
                        }
                        className="mt-0.5"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-medium">{t.name}</span>
                          <span className="shrink-0 text-xs tabular-nums">
                            {formatCurrency(t.price)}
                          </span>
                        </span>
                        <span className="text-muted-foreground block truncate text-[11px]">
                          {t.code} · {t.sampleType} · TAT {t.turnaroundHours}h
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium">Priority</span>
              {(["ROUTINE", "URGENT", "STAT"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={field.value === p}
                  onClick={() => field.onChange(p)}
                  className={cn(
                    "hover:bg-accent h-8 rounded-md border px-3 text-xs font-semibold transition-colors",
                    field.value === p &&
                      (p === "STAT"
                        ? "border-critical bg-critical text-white dark:bg-red-700"
                        : p === "URGENT"
                          ? "border-warning bg-warning/20"
                          : "border-primary bg-primary/10 text-primary"),
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        />
        <TextareaField
          control={form.control}
          name="clinicalNotes"
          label="Clinical notes for the lab"
          rows={2}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-muted-foreground text-xs">
            {selected.length} test{selected.length === 1 ? "" : "s"} ·{" "}
            <span className="text-foreground font-semibold">{formatCurrency(total)}</span> added to
            the visit invoice
          </p>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? <Loader2 className="animate-spin" /> : <FlaskConical />} Place order
          </Button>
        </div>
      </form>
    </Form>
  );
}
