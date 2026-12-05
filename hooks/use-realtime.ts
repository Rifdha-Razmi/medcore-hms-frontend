"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL, USE_MOCK_API } from "@/constants/api";
import { useAuthStore } from "@/store/auth-store";
import { useNotificationStore } from "@/store/notification-store";
import { qk } from "@/services/keys";
import type { AppNotification } from "@/types";

/**
 * Real-time notifications (PRD §7.8).
 * - Real backend: Socket.IO client authenticated with the access token; the server joins
 *   the socket to a `user:{id}` room and emits `notification:new`.
 * - Mock mode: subscribes to the in-browser event bus (BroadcastChannel across tabs).
 */
export function useRealtime() {
  const userId = useAuthStore((s) => s.user?.id);
  const token = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const setConnected = useNotificationStore((s) => s.setConnected);

  useEffect(() => {
    if (!userId || !token) return;

    const handle = (n: AppNotification) => {
      if (n.userId !== userId) return;
      qc.invalidateQueries({ queryKey: qk.notifications });
      // Domain data probably changed as well — refresh the relevant lists.
      const related: Record<string, readonly unknown[][]> = {
        APPOINTMENT_CONFIRMED: [[...qk.appointments]],
        EMERGENCY_APPOINTMENT: [[...qk.appointments]],
        LAB_REPORT_APPROVED: [[...qk.labOrders]],
        PRESCRIPTION_READY: [[...qk.prescriptions]],
        INVOICE_GENERATED: [[...qk.invoices]],
        PAYMENT_RECEIVED: [[...qk.invoices], [...qk.payments]],
        LOW_STOCK_ALERT: [[...qk.medicines]],
        APPOINTMENT_REMINDER: [[...qk.appointments]],
      };
      related[n.event]?.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      const isUrgent = n.event === "EMERGENCY_APPOINTMENT" || n.title.includes("Critical");
      // Toast id = notification id, so the same notification is never shown twice.
      (isUrgent ? toast.error : toast.info)(n.title, { id: n.id, description: n.body });
    };

    if (USE_MOCK_API) {
      let active = true;
      let off: (() => void) | undefined;
      import("@/services/mock/realtime-bus").then(({ mockBus }) => {
        // The effect may have been cleaned up (logout, user switch) before the import resolved.
        if (!active) return;
        setConnected(true);
        off = mockBus.subscribe((event, payload) => {
          if (event === "notification:new") handle(payload as AppNotification);
        });
      });
      return () => {
        active = false;
        off?.();
        setConnected(false);
      };
    }

    const socket: Socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket"],
      withCredentials: true,
      reconnectionDelayMax: 10_000,
    });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("notification:new", handle);
    return () => {
      socket.off("notification:new", handle);
      socket.disconnect();
      setConnected(false);
    };
  }, [userId, token, qc, setConnected]);
}
