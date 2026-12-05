"use client";

import { useEffect, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAYMENT_METHOD_LABELS } from "@/constants/status";
import {
  useCashPayment,
  useInvoice,
  useStartCheckout,
  completeMockGateway,
} from "@/services/billing";
import { errorMessage } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Invoice, PaymentMethod } from "@/types";

const ICON: Record<PaymentMethod, typeof CreditCard> = {
  STRIPE_CARD: CreditCard,
  RAZORPAY_UPI: Smartphone,
  RAZORPAY_NETBANKING: Landmark,
  CASH: Banknote,
};

type Step = "method" | "gateway" | "confirming" | "done";

/**
 * Payment flow (PRD §7.7). Card/UPI/Netbanking go through the gateway; the invoice is only
 * marked PAID after the backend verifies the webhook signature — the UI polls for that.
 */
export function PaymentDialog({
  invoice,
  open,
  onOpenChange,
  methods,
}: {
  invoice: Invoice;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  methods: PaymentMethod[];
}) {
  const [method, setMethod] = useState<PaymentMethod>(methods[0] ?? "STRIPE_CARD");
  const [step, setStep] = useState<Step>("method");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [card, setCard] = useState({ number: "", expiry: "", cvc: "", upi: "" });
  const [cash, setCash] = useState(String(invoice.balance));
  const [busy, setBusy] = useState(false);
  const checkout = useStartCheckout();
  const cashPay = useCashPayment();
  const [startBalance, setStartBalance] = useState(invoice.balance);
  const poll = useInvoice(invoice.id, { refetchInterval: step === "confirming" ? 1200 : false });

  useEffect(() => {
    if (step === "confirming" && poll.data && poll.data.balance < startBalance) setStep("done");
  }, [poll.data, step, startBalance]);

  useEffect(() => {
    if (!open) {
      setStep("method");
      setPaymentId(null);
    }
  }, [open]);

  const begin = () => {
    setStartBalance(invoice.balance);
    if (method === "CASH") {
      cashPay.mutate(
        { invoiceId: invoice.id, amount: Number(cash) },
        { onSuccess: () => setStep("done") },
      );
      return;
    }
    checkout.mutate(
      { invoiceId: invoice.id, method },
      {
        onSuccess: (session) => {
          if (session.checkoutUrl) {
            window.location.assign(session.checkoutUrl); // real gateway-hosted checkout
            return;
          }
          setPaymentId(session.paymentId);
          setStep("gateway");
        },
      },
    );
  };

  // Pay stays disabled until the details the gateway needs are filled in.
  const detailsReady =
    method === "STRIPE_CARD"
      ? card.number.replace(/\s/g, "").length >= 15 &&
        /^\d{2}\s*\/\s*\d{2}$/.test(card.expiry.trim()) &&
        /^\d{3,4}$/.test(card.cvc.trim())
      : method === "RAZORPAY_UPI"
        ? /^[\w.-]{2,}@[a-z]{2,}$/i.test(card.upi.trim())
        : true;

  const payAtGateway = async () => {
    if (!paymentId) return;
    const digits = card.number.replace(/\s/g, "");
    const decline = method === "STRIPE_CARD" && digits !== "4242424242424242";
    setBusy(true);
    try {
      await completeMockGateway(paymentId, decline ? "fail" : "success");
      setStep("confirming");
    } catch (e) {
      toast.error(errorMessage(e));
      setStep("method");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "done" ? "Payment received" : `Pay ${formatCurrency(invoice.balance, true)}`}
          </DialogTitle>
          <DialogDescription>
            {invoice.number} · {invoice.patient.name}
          </DialogDescription>
        </DialogHeader>

        {step === "method" && (
          <div className="space-y-4">
            <div className="grid gap-2" role="radiogroup" aria-label="Payment method">
              {methods.map((m) => {
                const Icon = ICON[m];
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={method === m}
                    onClick={() => setMethod(m)}
                    className={cn(
                      "hover:bg-accent flex items-center gap-3 rounded-md border p-3 text-left transition-colors",
                      method === m && "border-primary bg-primary/[0.06] ring-primary ring-1",
                    )}
                  >
                    <Icon className="text-muted-foreground size-5" />
                    <span className="text-sm font-medium">{PAYMENT_METHOD_LABELS[m]}</span>
                  </button>
                );
              })}
            </div>
            {method === "CASH" && (
              <div className="grid gap-1.5">
                <Label htmlFor="cash">Amount received</Label>
                <Input
                  id="cash"
                  type="number"
                  min={1}
                  max={invoice.balance}
                  value={cash}
                  onChange={(e) => setCash(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            )}
            <Button
              className="w-full"
              size="lg"
              disabled={
                checkout.isPending ||
                cashPay.isPending ||
                (method === "CASH" && !(Number(cash) > 0))
              }
              onClick={begin}
            >
              {(checkout.isPending || cashPay.isPending) && <Loader2 className="animate-spin" />}
              {method === "CASH" ? "Record cash payment" : "Continue to secure payment"}
            </Button>
          </div>
        )}

        {step === "gateway" && (
          <div className="space-y-4">
            <div className="bg-muted/30 rounded-md border p-3">
              <p className="text-muted-foreground mb-3 flex items-center gap-1.5 text-xs font-medium">
                <Lock className="size-3.5" /> {method === "STRIPE_CARD" ? "Stripe" : "Razorpay"}
              </p>
              {method === "STRIPE_CARD" ? (
                <div className="grid gap-2">
                  <Input
                    aria-label="Card number"
                    placeholder="Card number"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    value={card.number}
                    onChange={(e) => setCard({ ...card, number: e.target.value })}
                    className="font-mono"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      aria-label="Expiry"
                      placeholder="MM / YY"
                      autoComplete="cc-exp"
                      value={card.expiry}
                      onChange={(e) => setCard({ ...card, expiry: e.target.value })}
                      className="font-mono"
                    />
                    <Input
                      aria-label="CVC"
                      placeholder="CVC"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={card.cvc}
                      onChange={(e) => setCard({ ...card, cvc: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                </div>
              ) : method === "RAZORPAY_UPI" ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="upi">UPI ID</Label>
                  <Input
                    id="upi"
                    placeholder="name@bank"
                    value={card.upi}
                    onChange={(e) => setCard({ ...card, upi: e.target.value })}
                  />
                </div>
              ) : (
                <p className="text-sm">
                  You&apos;ll be redirected to your bank to authorise{" "}
                  {formatCurrency(invoice.balance, true)}.
                </p>
              )}
            </div>
            <Button
              className="w-full"
              size="lg"
              onClick={payAtGateway}
              disabled={busy || !detailsReady}
            >
              {busy && <Loader2 className="animate-spin" />} Pay{" "}
              {formatCurrency(invoice.balance, true)}
            </Button>
          </div>
        )}

        {step === "confirming" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center" aria-live="polite">
            <Loader2 className="text-primary size-8 animate-spin" />
            <p className="text-sm font-medium">Confirming your payment…</p>
            <p className="text-muted-foreground text-xs">Please don&apos;t close this window.</p>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center" aria-live="polite">
            <span className="bg-success/15 text-success flex size-12 items-center justify-center rounded-full">
              <CheckCircle2 className="size-6" />
            </span>
            <p className="text-sm font-medium">Payment successful</p>
            <p className="text-muted-foreground text-xs">
              A receipt has been emailed{method !== "CASH" ? " and texted" : ""} to the patient.
            </p>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
