"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { NumberField, SelectField, TextField } from "@/components/shared/form-fields";
import {
  medicineBatchSchema,
  medicineSchema,
  type MedicineBatchInput,
  type MedicineInput,
} from "@/lib/validators/admin";
import { useCreateMedicine, useReceiveBatch } from "@/services/orders";
import type { Medicine } from "@/types";

export function ReceiveStockDialog({
  medicine,
  onOpenChange,
}: {
  medicine: Medicine | null;
  onOpenChange: (o: boolean) => void;
}) {
  const receive = useReceiveBatch();
  const form = useForm<MedicineBatchInput>({
    resolver: zodResolver(medicineBatchSchema),
    defaultValues: {
      batchNumber: "",
      manufacturingDate: format(new Date(), "yyyy-MM-dd"),
      expiryDate: "",
      quantity: 100,
      unitCost: 0,
      mrp: 0,
    },
  });
  return (
    <Dialog open={!!medicine} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Receive stock</DialogTitle>
          <DialogDescription>
            {medicine?.name} {medicine?.strength} · new batch
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              receive.mutate(
                { medicineId: medicine!.id, ...v },
                {
                  onSuccess: () => {
                    form.reset();
                    onOpenChange(false);
                  },
                },
              ),
            )}
          >
            <TextField
              control={form.control}
              name="batchNumber"
              label="Batch number"
              required
              className="sm:col-span-2"
            />
            <TextField
              control={form.control}
              name="manufacturingDate"
              label="Manufactured"
              type="date"
              required
            />
            <TextField
              control={form.control}
              name="expiryDate"
              label="Expiry"
              type="date"
              required
            />
            <NumberField
              control={form.control}
              name="quantity"
              label={`Quantity (${medicine?.unit ?? "units"})`}
              step="1"
              required
            />
            <NumberField
              control={form.control}
              name="unitCost"
              label="Unit cost"
              unit="₹"
              step="0.01"
              required
            />
            <NumberField
              control={form.control}
              name="mrp"
              label="MRP"
              unit="₹"
              step="0.01"
              required
            />
            <DialogFooter className="sm:col-span-2">
              <Button type="submit" disabled={receive.isPending}>
                {receive.isPending && <Loader2 className="animate-spin" />} Receive batch
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMedicineDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const create = useCreateMedicine();
  const form = useForm<MedicineInput>({
    resolver: zodResolver(medicineSchema),
    defaultValues: {
      name: "",
      genericName: "",
      form: "TABLET",
      strength: "",
      manufacturer: "",
      category: "",
      unit: "tablet",
      reorderLevel: 100,
    },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add medicine</DialogTitle>
          <DialogDescription>
            Add to the formulary, then receive stock as batches.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              create.mutate(v, {
                onSuccess: () => {
                  form.reset();
                  onOpenChange(false);
                },
              }),
            )}
          >
            <TextField control={form.control} name="name" label="Brand name" required />
            <TextField control={form.control} name="genericName" label="Generic name" required />
            <SelectField
              control={form.control}
              name="form"
              label="Form"
              options={["TABLET", "CAPSULE", "SYRUP", "INJECTION", "TOPICAL"].map((f) => ({
                value: f,
                label: f.toLowerCase(),
              }))}
            />
            <TextField
              control={form.control}
              name="strength"
              label="Strength"
              required
              placeholder="500 mg"
            />
            <TextField control={form.control} name="manufacturer" label="Manufacturer" required />
            <TextField
              control={form.control}
              name="category"
              label="Category"
              required
              placeholder="Antibiotic"
            />
            <TextField control={form.control} name="unit" label="Dispensing unit" required />
            <NumberField
              control={form.control}
              name="reorderLevel"
              label="Reorder level"
              step="1"
              required
            />
            <DialogFooter className="sm:col-span-2">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending && <Loader2 className="animate-spin" />} Add medicine
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
