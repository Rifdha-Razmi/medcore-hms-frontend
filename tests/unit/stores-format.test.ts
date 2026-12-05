import { describe, expect, it } from "vitest";
import { useAuthStore } from "@/store/auth-store";
import { useSidebarStore } from "@/store/sidebar-store";
import { useThemeStore } from "@/store/theme-store";
import { useNotificationStore } from "@/store/notification-store";
import {
  formatCompact,
  formatCurrency,
  formatDate,
  formatDayLabel,
  formatFileSize,
  formatNumber,
  formatRelative,
  formatTime,
  fullName,
  titleCase,
} from "@/lib/format";
import { Role, type AuthUser } from "@/types";

describe("zustand stores", () => {
  it("auth store tracks session, roles and permissions", () => {
    const user = {
      id: "u",
      role: Role.PHARMACIST,
      permissions: ["pharmacy:dispense"],
    } as unknown as AuthUser;
    useAuthStore.getState().setSession("tok", user);
    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useAuthStore.getState().hasRole(Role.PHARMACIST)).toBe(true);
    expect(useAuthStore.getState().can("pharmacy:dispense")).toBe(true);
    expect(useAuthStore.getState().can("emr:write")).toBe(false);
    useAuthStore.getState().setToken("tok2");
    expect(useAuthStore.getState().accessToken).toBe("tok2");
    useAuthStore.getState().clear();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("sidebar, theme and notification stores", () => {
    const c = useSidebarStore.getState().collapsed;
    useSidebarStore.getState().toggleCollapsed();
    expect(useSidebarStore.getState().collapsed).toBe(!c);
    useSidebarStore.getState().setMobileOpen(true);
    expect(useSidebarStore.getState().mobileOpen).toBe(true);
    useThemeStore.getState().setTheme("light");
    useThemeStore.getState().toggle();
    expect(useThemeStore.getState().theme).toBe("dark");
    useNotificationStore.getState().setUnreadCount(2);
    useNotificationStore.getState().increment();
    useNotificationStore.getState().setConnected(true);
    expect(useNotificationStore.getState()).toMatchObject({ unreadCount: 3, connected: true });
  });
});

describe("formatters", () => {
  it("formats money, numbers and sizes for India", () => {
    expect(formatCurrency(125000)).toBe("₹1,25,000");
    expect(formatCurrency(12.5, true)).toBe("₹12.50");
    expect(formatNumber(1234567)).toBe("12,34,567");
    expect(formatCompact(1500)).toMatch(/1\.5/);
    expect(formatFileSize(500)).toBe("500 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(3 * 1024 * 1024)).toBe("3.0 MB");
  });
  it("formats dates and names", () => {
    expect(formatDate("2026-01-05T10:00:00")).toBe("05 Jan 2026");
    expect(formatTime("2026-01-05T15:30:00")).toBe("3:30 PM");
    expect(formatDayLabel(new Date())).toBe("Today");
    expect(formatRelative(new Date(Date.now() - 120_000))).toMatch(/2 minutes ago/);
    expect(fullName({ firstName: "Arjun", lastName: "Nair" })).toBe("Arjun Nair");
    expect(titleCase("MULTI_SPECIALITY")).toBe("Multi Speciality");
  });
});
