"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Loader2,
  Play,
  Send,
  ShieldCheck,
  TestTube,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { KeyValue, KeyValueGrid } from "@/components/shared/key-value";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState, PageSkeleton } from "@/components/shared/states";
import { LAB_STATUS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import {
  useLabOrder,
  useLabTests,
  useLabTransition,
  useReviewLabResult,
  useUploadLabResult,
} from "@/services/orders";
import { flagLabValue, formatRefRange } from "@/lib/clinical";
import { formatDateTime, formatFileSize } from "@/lib/format";
import { uploadFile, type UploadedFile } from "@/lib/uploads";
import { cn } from "@/lib/utils";
import { LabResultTable } from "../lab/lab-result-table";
import { LabTimeline } from "../lab/lab-timeline";

/** Lab technician workspace for one order: collect → process → enter results → senior review. */
export function ResultEntry({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { can } = useAuth();
  const { data: order, isLoading, error, refetch } = useLabOrder(orderId);
  const { data: catalogue } = useLabTests();
  const transition = useLabTransition();
  const upload = useUploadLabResult();
  const review = useReviewLabResult();
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [remarks, setRemarks] = useState("");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // A report returned for correction keeps its values, so only the wrong ones need re-entering.
  const previous = order?.results;
  useEffect(() => {
    if (!previous?.length) return;
    setValues((cur) =>
      Object.keys(cur).length
        ? cur
        : Object.fromEntries(
            previous.map((r) => [
              r.testId,
              Object.fromEntries(r.values.map((v) => [v.key, v.value])),
            ]),
          ),
    );
  }, [previous]);

  const tests = useMemo(
    () =>
      order ? order.tests.map((t) => catalogue?.find((c) => c.id === t.id)).filter(Boolean) : [],
    [order, catalogue],
  );
  if (isLoading) return <PageSkeleton />;
  if (error || !order) return <ErrorState error={error} onRetry={() => refetch()} />;

  const canEnter =
    order.status === "PROCESSING" ||
    order.status === "SAMPLE_COLLECTED" ||
    order.status === "REJECTED";
  const filled = tests.every((t) =>
    t!.parameters.every((p) => (values[t!.id]?.[p.key] ?? "").trim() !== ""),
  );
  const canApprove = can("lab:approve") && order.status === "RESULT_UPLOADED";

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/lab/orders">
          <ArrowLeft /> Worklist
        </Link>
      </Button>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-semibold">{order.number}</h1>
            <StatusBadge map={LAB_STATUS} status={order.status} />
            {order.priority !== "ROUTINE" && (
              <span className="bg-critical rounded px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-red-700">
                {order.priority}
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {order.patient.name} · <span className="font-mono">{order.patient.mrn}</span> · ordered
            by {order.doctor.name}
          </p>
        </div>
        <div className="flex gap-2">
          {order.status === "ORDERED" && (
            <Button
              disabled={transition.isPending}
              onClick={() => transition.mutate({ id: order.id, action: "collect" })}
            >
              <TestTube /> Mark sample collected
            </Button>
          )}
          {order.status === "SAMPLE_COLLECTED" && (
            <Button
              disabled={transition.isPending}
              onClick={() => transition.mutate({ id: order.id, action: "processing" })}
            >
              <Play /> Start processing
            </Button>
          )}
        </div>
      </div>
      <Card className="p-4">
        <LabTimeline order={order} />
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {canEnter ? (
            <SectionCard
              title="Enter results"
              description="Values outside the reference range are flagged automatically."
            >
              <div className="space-y-5">
                {tests.map((t) => (
                  <div key={t!.id}>
                    <p className="mb-2 text-[13px] font-semibold">
                      {t!.name}{" "}
                      <span className="text-muted-foreground font-mono text-xs font-normal whitespace-nowrap">
                        {t!.code}
                      </span>
                    </p>
                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full text-[13px]">
                        <thead className="bg-muted/50 text-muted-foreground text-[11px] tracking-wide uppercase">
                          <tr>
                            <th className="px-3 py-1.5 text-left font-semibold">Parameter</th>
                            <th className="w-40 px-3 py-1.5 text-left font-semibold">Value</th>
                            <th className="px-3 py-1.5 text-left font-semibold">Reference</th>
                          </tr>
                        </thead>
                        <tbody>
                          {t!.parameters.map((p) => {
                            const val = values[t!.id]?.[p.key] ?? "";
                            const flag = flagLabValue(val, p);
                            return (
                              <tr key={p.key} className="border-t">
                                <td className="px-3 py-1.5">{p.name}</td>
                                <td className="px-3 py-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <Input
                                      inputMode="decimal"
                                      aria-label={`${p.name} value`}
                                      value={val}
                                      onChange={(e) =>
                                        setValues((s) => ({
                                          ...s,
                                          [t!.id]: { ...s[t!.id], [p.key]: e.target.value },
                                        }))
                                      }
                                      className={cn(
                                        "h-8 tabular-nums",
                                        flag !== "NORMAL" && "border-critical text-critical",
                                      )}
                                    />
                                    <span className="text-muted-foreground w-14 shrink-0 text-[11px]">
                                      {p.unit}
                                    </span>
                                  </div>
                                </td>
                                <td className="text-muted-foreground px-3 py-1.5 text-xs">
                                  {formatRefRange(p)}
                                  {flag !== "NORMAL" && (
                                    <span className="text-critical ml-2 font-semibold">{flag}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>PDF report (optional)</Label>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        setUploading(true);
                        try {
                          setFile(await uploadFile(f, ["application/pdf"]));
                        } catch (err) {
                          toast.error((err as Error).message);
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <Loader2 className="animate-spin" />
                      ) : file ? (
                        <FileText />
                      ) : (
                        <Upload />
                      )}
                      {file ? `${file.name} (${formatFileSize(file.size)})` : "Attach analyser PDF"}
                    </Button>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="remarks">Technician remarks</Label>
                    <Textarea
                      id="remarks"
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    disabled={!filled || upload.isPending}
                    onClick={() =>
                      upload.mutate(
                        {
                          id: order.id,
                          results: tests.map((t) => ({
                            testId: t!.id,
                            values: values[t!.id] ?? {},
                          })),
                          remarks: remarks || undefined,
                          reportFile: file ?? undefined,
                        },
                        { onSuccess: () => router.push("/lab/orders") },
                      )
                    }
                  >
                    {upload.isPending ? <Loader2 className="animate-spin" /> : <Send />} Submit for
                    approval
                  </Button>
                </div>
              </div>
            </SectionCard>
          ) : order.results ? (
            <SectionCard title="Results">
              <LabResultTable results={order.results} />
            </SectionCard>
          ) : (
            <SectionCard title="Results">
              <p className="text-muted-foreground text-sm">
                Collect the sample and start processing to enter results.
              </p>
            </SectionCard>
          )}

          {order.status === "RESULT_UPLOADED" && (
            <SectionCard
              title="Senior review"
              description="Approval releases the report to the doctor and the patient portal."
            >
              {canApprove ? (
                <div className="space-y-3">
                  <Textarea
                    rows={2}
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder="Review remarks (required to reject)"
                    aria-label="Review remarks"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      disabled={review.isPending || reviewRemarks.trim().length < 3}
                      onClick={() =>
                        review.mutate(
                          { id: order.id, decision: "REJECT", remarks: reviewRemarks },
                          { onSuccess: () => router.push("/lab/approvals") },
                        )
                      }
                    >
                      <XCircle /> Return for correction
                    </Button>
                    <Button
                      disabled={review.isPending}
                      onClick={() =>
                        review.mutate(
                          {
                            id: order.id,
                            decision: "APPROVE",
                            remarks: reviewRemarks || undefined,
                          },
                          { onSuccess: () => router.push("/lab/approvals") },
                        )
                      }
                    >
                      {review.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}{" "}
                      Approve & release
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                  <ShieldCheck className="size-4" /> Waiting for a senior lab technologist to
                  approve.
                </p>
              )}
            </SectionCard>
          )}
        </div>
        <SectionCard title="Order details">
          <KeyValueGrid className="grid-cols-1 sm:grid-cols-1">
            <KeyValue
              label="Tests"
              value={order.tests.map((t) => `${t.name} (${t.code})`).join(", ")}
              className="[&_dd]:whitespace-normal"
            />
            <KeyValue
              label="Samples"
              value={Array.from(new Set(order.tests.map((t) => t.sampleType))).join(", ")}
            />
            <KeyValue label="Ordered" value={formatDateTime(order.createdAt)} />
            <KeyValue
              label="Clinical notes"
              value={order.clinicalNotes}
              className="[&_dd]:whitespace-normal"
            />
            {order.reviewRemarks && (
              <KeyValue
                label="Reviewer remarks"
                value={order.reviewRemarks}
                className="[&_dd]:whitespace-normal"
              />
            )}
          </KeyValueGrid>
        </SectionCard>
      </div>
    </div>
  );
}
