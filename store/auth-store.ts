import { create } from "zustand";
import type { AuthUser, Permission, Role } from "@/types";

type AuthStatus = "idle" | "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  /** Access token lives in memory only (never localStorage) — PRD §7.1. */
  accessToken: string | null;
  user: AuthUser | null;
  status: AuthStatus;
  setSession: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  setToken: (token: string) => void;
  setStatus: (status: AuthStatus) => void;
  clear: () => void;
  hasRole: (...roles: Role[]) => boolean;
  can: (permission: Permission) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  status: "idle",
  setSession: (accessToken, user) => set({ accessToken, user, status: "authenticated" }),
  setUser: (user) => set({ user }),
  setToken: (accessToken) => set({ accessToken }),
  setStatus: (status) => set({ status }),
  clear: () => set({ accessToken: null, user: null, status: "unauthenticated" }),
  hasRole: (...roles) => {
    const u = get().user;
    return !!u && roles.includes(u.role);
  },
  can: (permission) => !!get().user?.permissions.includes(permission),
}));
