import { create } from "zustand";

interface NotificationState {
  unreadCount: number;
  connected: boolean;
  setUnreadCount: (n: number) => void;
  increment: () => void;
  setConnected: (c: boolean) => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  connected: false,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  increment: () => set((s) => ({ unreadCount: s.unreadCount + 1 })),
  setConnected: (connected) => set({ connected }),
}));
