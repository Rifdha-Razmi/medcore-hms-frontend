"use client";

import { useRef, useState } from "react";
import { FileImage, FileText, History, Loader2, Lock, Paperclip, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime, formatFileSize } from "@/lib/format";
import { uploadFile } from "@/lib/uploads";
import { useAddAddendum, useAddAttachment } from "@/services/clinical";
import type { MedicalRecord } from "@/types";
import { VitalsDisplay } from "./vitals-display";

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-muted-foreground mb-1 text-[11px] font-semibold tracking-wide uppercase">
        {label}
      </p>
      <div className="text-[13px] leading-relaxed">{children}</div>
    </div>
  );
}

/** Read-only medical record with append-only addenda and attachments. */
export function RecordView({ record, canAppend }: { record: MedicalRecord; canAppend?: boolean }) {
  const [note, setNote] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const addAddendum = useAddAddendum();
  const addAttachment = useAddAttachment();
  const fh = record.familyHistory;
  const familyFlags = (["diabetes", "hypertension", "cancer", "cardiac"] as const).filter(
    (k) => fh[k],
  );

  return (
    <div className="space-y-5">
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="size-3.5" /> Signed by {record.doctorName} ·{" "}
          {formatDateTime(record.createdAt)}
        </span>
        <span>{record.departmentName}</span>
      </div>
      <VitalsDisplay vitals={record.vitals} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Block label="Chief complaint">{record.chiefComplaint}</Block>
        <Block label="Symptoms">
          {record.symptoms.length ? (
            <div className="flex flex-wrap gap-1">
              {record.symptoms.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))}
            </div>
          ) : (
            "—"
          )}
        </Block>
      </div>
      <Block label="Diagnosis">
        <ul className="space-y-1">
          {record.diagnoses.map((d, i) => (
            <li key={i} className="flex items-center gap-2">
              <Badge variant={d.type === "CONFIRMED" ? "info" : "outline"}>
                {d.type === "CONFIRMED" ? "Confirmed" : "Differential"}
              </Badge>
              {d.icd10Code && (
                <span className="font-mono text-xs font-semibold whitespace-nowrap">
                  {d.icd10Code}
                </span>
              )}
              <span>{d.description}</span>
            </li>
          ))}
        </ul>
      </Block>
      <div className="grid gap-5 sm:grid-cols-2">
        <Block label="Treatment plan">
          <p className="whitespace-pre-line">{record.treatmentPlan}</p>
        </Block>
        <Block label="Instructions">
          <p className="whitespace-pre-line">{record.instructions || "—"}</p>
        </Block>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Block label="Allergies / ADR">
          {record.allergies.length
            ? record.allergies.map((a, i) => (
                <p key={i}>
                  <span className="text-critical font-medium">{a.substance}</span>
                  {a.reaction && ` — ${a.reaction}`}{" "}
                  <span className="text-muted-foreground text-xs">
                    ({a.severity.toLowerCase()})
                  </span>
                </p>
              ))
            : "None recorded"}
        </Block>
        <Block label="Medication history">
          {record.medicationHistory.length ? record.medicationHistory.join(", ") : "—"}
        </Block>
        <Block label="Family history">
          {familyFlags.length
            ? familyFlags.map((f) => (
                <Badge key={f} variant="outline" className="mr-1 capitalize">
                  {f}
                </Badge>
              ))
            : "No flags"}
          {fh.notes && <p className="text-muted-foreground mt-1 text-xs">{fh.notes}</p>}
        </Block>
      </div>
      {record.vaccinations.length > 0 && (
        <Block label="Vaccinations">
          <ul className="space-y-0.5">
            {record.vaccinations.map((v, i) => (
              <li key={i}>
                {formatDate(v.date)} — {v.vaccine}{" "}
                <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
                  #{v.batchNumber}
                </span>
                {v.nextDueDate && (
                  <span className="text-muted-foreground text-xs">
                    {" "}
                    · next due {formatDate(v.nextDueDate)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Block>
      )}

      <div className="rounded-md border">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="flex items-center gap-1.5 text-[13px] font-medium">
            <Paperclip className="text-muted-foreground size-4" /> Attachments (
            {record.attachments.length})
          </p>
          {canAppend && (
            <>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setUploading(true);
                  try {
                    const up = await uploadFile(file);
                    await addAttachment.mutateAsync({
                      patientId: record.patientId,
                      recordId: record.id,
                      ...up,
                    });
                  } catch (err) {
                    toast.error((err as Error).message);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? <Loader2 className="animate-spin" /> : <Upload />} Upload
              </Button>
            </>
          )}
        </div>
        {record.attachments.length ? (
          <ul className="divide-y">
            {record.attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                {a.mimeType.startsWith("image/") ? (
                  <FileImage className="text-muted-foreground size-4" />
                ) : (
                  <FileText className="text-muted-foreground size-4" />
                )}
                <a
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-medium hover:underline"
                >
                  {a.name}
                </a>
                <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                  {formatFileSize(a.size)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground px-3 py-3 text-xs">
            Scanned documents or images (PDF, PNG, JPG · max 20 MB).
          </p>
        )}
      </div>

      <div className="rounded-md border">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="flex items-center gap-1.5 text-[13px] font-medium">
            <History className="text-muted-foreground size-4" /> Addenda ({record.addenda.length})
          </p>
          {canAppend && !showAdd && (
            <Button size="sm" variant="outline" onClick={() => setShowAdd(true)}>
              <Plus /> Add addendum
            </Button>
          )}
        </div>
        <ul className="divide-y">
          {record.addenda.map((a) => (
            <li key={a.id} className="px-3 py-2">
              <p className="text-[13px] whitespace-pre-line">{a.note}</p>
              <p className="text-muted-foreground mt-0.5 text-[11px]">
                {a.authorName} · {formatDateTime(a.createdAt)}
              </p>
            </li>
          ))}
          {!record.addenda.length && !showAdd && (
            <li className="text-muted-foreground px-3 py-3 text-xs">No addenda.</li>
          )}
        </ul>
        {showAdd && (
          <div className="space-y-2 border-t p-3">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Addendum note (timestamped and signed; cannot be edited later)"
              aria-label="Addendum note"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={note.trim().length < 3 || addAddendum.isPending}
                onClick={() =>
                  addAddendum.mutate(
                    { patientId: record.patientId, recordId: record.id, note },
                    {
                      onSuccess: () => {
                        setNote("");
                        setShowAdd(false);
                      },
                    },
                  )
                }
              >
                {addAddendum.isPending && <Loader2 className="animate-spin" />} Sign & append
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
