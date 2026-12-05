import type { AppNotification } from "@/types";

/**
 * Mock stand-in for the Socket.IO event bus. Uses BroadcastChannel so events
 * reach every open tab (e.g. doctor + patient demo side by side).
 */
type Listener = (event: string, payload: unknown) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel("medcore-realtime");
    channel.onmessage = (e: MessageEvent<{ event: string; payload: unknown }>) =>
      listeners.forEach((l) => l(e.data.event, e.data.payload));
  }
  return channel;
}

export const mockBus = {
  emit(event: string, payload: unknown) {
    listeners.forEach((l) => l(event, payload));
    try {
      getChannel()?.postMessage({ event, payload });
    } catch {
      /* ignore */
    }
  },
  subscribe(listener: Listener) {
    getChannel();
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  notify(n: AppNotification) {
    this.emit("notification:new", n);
  },
};
