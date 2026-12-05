"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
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
import { usePatients } from "@/services/clinical";
import { useDebounce } from "@/hooks/use-debounce";
import { ageFromDob, fullName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Patient } from "@/types";

export function PatientPicker({
  value,
  onChange,
  invalid,
  placeholder = "Search by name, MRN or phone",
  excludeIds = [],
}: {
  value?: Patient | null;
  onChange: (p: Patient) => void;
  invalid?: boolean;
  placeholder?: string;
  /** Patients that must not be offered (e.g. already admitted to a bed). */
  excludeIds?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const search = useDebounce(q, 250);
  // Ask for extra rows so the list still shows 8 after leaving out excluded patients.
  const { data, isFetching } = usePatients(
    { search, limit: Math.min(8 + excludeIds.length, 100) },
    open,
  );
  const patients = (data?.data ?? []).filter((p) => !excludeIds.includes(p.id)).slice(0, 8);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-label={value ? `Patient: ${fullName(value)}` : "Patient"}
          aria-expanded={open}
          aria-invalid={invalid}
          className={cn(
            "aria-invalid:border-destructive h-auto min-h-9 w-full justify-between py-1.5 font-normal",
            !value && "text-muted-foreground",
          )}
        >
          {value ? (
            <span className="flex min-w-0 flex-col items-start">
              <span className="text-foreground truncate text-sm font-medium">
                {fullName(value)}
              </span>
              <span className="text-muted-foreground truncate text-xs">
                {value.mrn} · {ageFromDob(value.dateOfBirth)}y {value.gender[0]} · {value.phone}
              </span>
            </span>
          ) : (
            placeholder
          )}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Name, MRN, phone…" />
          <CommandList>
            <CommandEmpty>{isFetching ? "Searching…" : "No patients found."}</CommandEmpty>
            <CommandGroup>
              {patients.map((p) => (
                <CommandItem
                  key={p.id}
                  value={p.id}
                  onSelect={() => {
                    onChange(p);
                    setOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{fullName(p)}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {p.mrn} · {ageFromDob(p.dateOfBirth)}y {p.gender[0]} · {p.phone}
                    </p>
                  </div>
                  {value?.id === p.id && <Check className="text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
