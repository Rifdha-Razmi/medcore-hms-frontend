"use client";

import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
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
import { useIcd10Search } from "@/services/clinical";
import { useDebounce } from "@/hooks/use-debounce";
import type { Icd10Code } from "@/types";

export function Icd10Combobox({
  value,
  onSelect,
}: {
  value?: string;
  onSelect: (c: Icd10Code) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const search = useDebounce(q, 200);
  const { data, isFetching } = useIcd10Search(search);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-between font-mono text-xs font-normal"
          aria-label="ICD-10 code"
        >
          {value || <span className="text-muted-foreground font-sans">ICD-10</span>}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Search code or condition…" />
          <CommandList>
            <CommandEmpty>{isFetching ? "Searching…" : "No codes found"}</CommandEmpty>
            <CommandGroup>
              {data?.map((c) => (
                <CommandItem
                  key={c.code}
                  value={c.code}
                  onSelect={() => {
                    onSelect(c);
                    setOpen(false);
                  }}
                >
                  <span className="w-14 shrink-0 font-mono text-xs font-semibold">{c.code}</span>
                  <span className="truncate text-xs">{c.description}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
