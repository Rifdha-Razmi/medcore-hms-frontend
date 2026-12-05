"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, PanelLeft } from "lucide-react";
import { NAVIGATION, type NavItem } from "@/constants/navigation";
import { ROLE_LABELS } from "@/constants/roles";
import { useAuthStore } from "@/store/auth-store";
import { useSidebarStore } from "@/store/sidebar-store";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "./logo";

function isActive(pathname: string, href: string, all: string[]) {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Prefer the most specific match so "/super-admin/hospitals/new" doesn't also light up "/super-admin/hospitals".
  return !all.some(
    (h) => h !== href && h.startsWith(href) && (pathname === h || pathname.startsWith(`${h}/`)),
  );
}

function NavLink({
  item,
  collapsed,
  active,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
}) {
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-primary/60 relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
        active &&
          "bg-sidebar-active text-sidebar-active-foreground hover:bg-sidebar-active hover:text-sidebar-active-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <span
          className="bg-sidebar-indicator absolute inset-y-1.5 left-0 w-[3px] rounded-r"
          aria-hidden
        />
      )}
      <item.icon className="size-[18px] shrink-0" />
      {!collapsed && <span className="truncate">{item.title}</span>}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.title}</TooltipContent>
    </Tooltip>
  );
}

function SidebarBody({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user);
  const pathname = usePathname();
  const toggle = useSidebarStore((s) => s.toggleCollapsed);
  if (!user) return null;
  const sections = NAVIGATION[user.role];
  const allHrefs = sections.flatMap((s) => s.items.map((i) => i.href));

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <div
        className={cn(
          "border-sidebar-border flex h-14 items-center border-b px-3",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        {collapsed ? <LogoMark /> : <Logo inverted />}
        {!collapsed && (
          <button
            onClick={toggle}
            className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground hidden rounded-md p-1.5 lg:block"
            aria-label="Collapse sidebar"
          >
            <PanelLeft className="size-4" />
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="border-sidebar-border bg-sidebar-accent/50 mx-3 mt-3 rounded-md border px-2.5 py-2">
          <div className="flex items-center gap-2">
            <Building2 className="text-sidebar-primary size-3.5 shrink-0" />
            <p className="truncate text-xs font-medium">
              {user.hospital?.name ?? "MedCore Platform"}
            </p>
          </div>
          <p className="text-sidebar-muted mt-0.5 pl-5.5 text-[11px]">{ROLE_LABELS[user.role]}</p>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main">
        {sections.map((section, i) => (
          <div key={i} className={cn(i > 0 && "mt-4")}>
            {section.label && !collapsed && (
              <p className="text-sidebar-muted mb-1 px-2.5 text-[10px] font-semibold tracking-[0.12em] uppercase">
                {section.label}
              </p>
            )}
            {section.label && collapsed && <div className="bg-sidebar-border mx-2 mb-2 h-px" />}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  collapsed={collapsed}
                  active={isActive(pathname, item.href, allHrefs)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {collapsed && (
        <button
          onClick={toggle}
          className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground mx-auto mb-3 hidden rounded-md p-2 lg:block"
          aria-label="Expand sidebar"
        >
          <PanelLeft className="size-4 rotate-180" />
        </button>
      )}
    </div>
  );
}

export function Sidebar() {
  const collapsed = useSidebarStore((s) => s.collapsed);
  const mobileOpen = useSidebarStore((s) => s.mobileOpen);
  const setMobileOpen = useSidebarStore((s) => s.setMobileOpen);
  return (
    <>
      <aside
        className={cn(
          "border-sidebar-border sticky top-0 hidden h-dvh shrink-0 border-r transition-[width] duration-200 lg:block",
          collapsed ? "w-[60px]" : "w-60",
        )}
      >
        <SidebarBody collapsed={collapsed} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="border-sidebar-border bg-sidebar [&>button]:text-sidebar-foreground w-64 p-0"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
