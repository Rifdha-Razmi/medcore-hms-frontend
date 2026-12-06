"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Loader2, PenLine, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionCard } from "@/components/shared/section-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useDoctor, useUpdateSignature } from "@/services/admin";
import { storeSignature } from "@/lib/signature";

const W = 480;
const H = 160;

function SignaturePad({ onSave, saving }: { onSave: (file: File) => void; saving: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f2a4a";
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const clear = () => {
    canvas.current?.getContext("2d")?.clearRect(0, 0, W, H);
    setEmpty(true);
  };

  const save = () =>
    canvas.current?.toBlob((blob) => {
      if (blob) onSave(new File([blob], "signature.png", { type: "image/png" }));
    }, "image/png");

  return (
    <div className="space-y-2">
      <canvas
        ref={canvas}
        width={W}
        height={H}
        aria-label="Signature drawing area — sign with your mouse, pen or finger"
        className="h-40 w-full max-w-[480px] cursor-crosshair touch-none rounded-md border border-dashed bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const ctx = e.currentTarget.getContext("2d")!;
          const { x, y } = point(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = e.currentTarget.getContext("2d")!;
          const { x, y } = point(e);
          ctx.lineTo(x, y);
          ctx.stroke();
          setEmpty(false);
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerLeave={() => (drawing.current = false)}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={clear} disabled={empty}>
          <Eraser /> Clear
        </Button>
        <Button type="button" size="sm" onClick={save} disabled={empty || saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Save />} Save signature
        </Button>
      </div>
    </div>
  );
}

/** Doctor's digital signature — overlaid on every prescription PDF (PRD §7.4). */
export function SignatureCard({ doctorId }: { doctorId: string }) {
  const doctor = useDoctor(doctorId);
  const update = useUpdateSignature();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = doctor.data?.signatureUrl;

  const persist = async (file: File) => {
    setBusy(true);
    try {
      const signatureUrl = await storeSignature(file);
      await update.mutateAsync({ doctorId, signatureUrl });
    } catch (e) {
      if (!(e instanceof Error && e.name === "ApiError")) toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard
      title="Digital signature"
      description="Printed on every prescription you issue. PNG or SVG, up to 1 MB."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-60 items-center justify-center rounded-md border bg-white">
            {doctor.isLoading ? (
              <Skeleton className="h-10 w-40" />
            ) : current ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current}
                alt="Your saved signature"
                className="max-h-16 max-w-56 object-contain"
              />
            ) : (
              <span className="text-xs text-slate-500">No signature saved</span>
            )}
          </div>
          {current && (
            <ConfirmDialog
              trigger={
                <Button variant="ghost" size="sm">
                  <Trash2 /> Remove
                </Button>
              }
              title="Remove your signature?"
              description="New prescriptions will show your printed name instead of a signature until you add a new one."
              confirmLabel="Remove"
              destructive
              onConfirm={() => update.mutateAsync({ doctorId, signatureUrl: "" })}
            />
          )}
        </div>
        <Tabs defaultValue="draw">
          <TabsList>
            <TabsTrigger value="draw">
              <PenLine /> Draw
            </TabsTrigger>
            <TabsTrigger value="upload">
              <Upload /> Upload image
            </TabsTrigger>
          </TabsList>
          <TabsContent value="draw">
            <SignaturePad onSave={persist} saving={busy} />
          </TabsContent>
          <TabsContent value="upload">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/svg+xml"
              className="hidden"
              aria-label="Signature image"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void persist(f);
              }}
            />
            <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="animate-spin" /> : <Upload />} Choose PNG or SVG
            </Button>
          </TabsContent>
        </Tabs>
        <p className="text-muted-foreground text-xs">
          Prescriptions keep the signature that was on file when they were issued.
        </p>
      </div>
    </SectionCard>
  );
}
