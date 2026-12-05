import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({
  map,
  status,
  className,
  withDot = true,
}: {
  map: Record<string, { label: string; variant: BadgeVariant; dot: string }>;
  status: string;
  className?: string;
  withDot?: boolean;
}) {
  const s = map[status] ?? { label: status, variant: "muted" as const, dot: "bg-muted-foreground" };
  return (
    <Badge variant={s.variant} className={className}>
      {withDot && <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden />}
      {s.label}
    </Badge>
  );
}
