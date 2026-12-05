"use client";

import { useState } from "react";
import { AlertTriangle, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMedicines } from "@/services/orders";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import type { Medicine } from "@/types";

/** Medicine search backed by the pharmacy inventory (PRD §7.4). */
export function MedicineCombobox({
  value,
  onSelect,
  invalid,
}: {
  value?: string;
  onSelect: (m: Medicine) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const search = useDebounce(q, 200);
  const { data, isFetching } = useMedicines({ search, limit: 12 }, open);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-invalid={invalid}
          className={cn(
            "aria-invalid:border-destructive w-full justify-between font-normal",
            !value && "text-muted-foreground",
          )}
        >
          <span className="truncate">{value || "Search medicine…"}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,380px)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Brand, generic or class…" />
          <CommandList>
            <CommandEmpty>{isFetching ? "Searching…" : "Not in inventory"}</CommandEmpty>
            <CommandGroup>
              {data?.data.map((m) => (
                <CommandItem
                  key={m.id}
                  value={m.id}
                  onSelect={() => {
                    onSelect(m);
                    setOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {m.name}{" "}
                      <span className="text-muted-foreground font-normal">{m.strength}</span>
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {m.genericName} · {m.form.toLowerCase()}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-[11px] tabular-nums",
                      m.totalStock === 0
                        ? "text-critical"
                        : m.isLowStock
                          ? "dark:text-warning text-[oklch(0.55_0.13_65)]"
                          : "text-muted-foreground",
                    )}
                  >
                    {m.totalStock === 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="size-3" /> Out
                      </span>
                    ) : (
                      `${m.totalStock} in stock`
                    )}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
