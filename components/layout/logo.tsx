import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="currentColor" className="text-primary" />
      <path d="M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5z" fill="white" opacity="0.95" />
      <path
        d="M8 16h4l2-3 3 6 2-3h5"
        stroke="currentColor"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-primary"
      />
    </svg>
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <div className="leading-none">
        <p
          className={cn(
            "text-[15px] font-semibold tracking-tight",
            inverted && "text-sidebar-foreground",
          )}
        >
          MedCore
        </p>
        <p
          className={cn(
            "text-[10px] font-medium tracking-[0.14em] uppercase",
            inverted ? "text-sidebar-muted" : "text-muted-foreground",
          )}
        >
          Hospital OS
        </p>
      </div>
    </div>
  );
}
