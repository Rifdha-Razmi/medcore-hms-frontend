"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileHeart, Pill, Search, Stethoscope } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGlobalSearch } from "@/services/notifications";
import { useDebounce } from "@/hooks/use-debounce";
import { Role } from "@/types";
import { useAuth } from "@/hooks/use-auth";

const ICONS = { patients: FileHeart, doctors: Stethoscope, medicines: Pill };
const LABELS = { patients: "Patients", doctors: "Doctors", medicines: "Medicines" };

/** ⌘K quick search across patients, doctors and medicines (PRD §02 Week 4). */
export function CommandSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const debounced = useDebounce(q, 250);
  const router = useRouter();
  const { user } = useAuth();
  const { data, isFetching } = useGlobalSearch({ q: debounced, limit: 15 });
  const enabled = user && user.role !== Role.PATIENT && user.role !== Role.SUPER_ADMIN;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);

  if (!enabled) return null;

  const groups = (["patients", "doctors", "medicines"] as const)
    .map((entity) => ({ entity, items: data?.data.filter((r) => r.entity === entity) ?? [] }))
    .filter((g) => g.items.length);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="bg-muted/40 text-muted-foreground hover:bg-muted flex h-9 w-full max-w-md items-center gap-2 rounded-md border px-3 text-sm transition-colors"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search patients, doctors, medicines…</span>
        <kbd
          aria-hidden
          className="bg-card hidden rounded border px-1.5 font-mono text-[10px] sm:inline"
        >
          ⌘K
        </kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl gap-0 overflow-hidden p-0 [&>button]:hidden">
          <DialogTitle className="sr-only">Global search</DialogTitle>
          <Command shouldFilter={false}>
            <CommandInput
              value={q}
              onValueChange={setQ}
              placeholder="Name, MRN, phone, specialisation, medicine…"
            />
            <CommandList>
              {debounced.length < 2 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  Type at least 2 characters to search.
                </p>
              ) : (
                <>
                  <CommandEmpty>{isFetching ? "Searching…" : "No matches found."}</CommandEmpty>
                  {groups.map((g) => {
                    const Icon = ICONS[g.entity];
                    return (
                      <CommandGroup key={g.entity} heading={LABELS[g.entity]}>
                        {g.items.slice(0, 5).map((r) => (
                          <CommandItem
                            key={r.id}
                            value={`${r.entity}-${r.id}`}
                            onSelect={() => {
                              setOpen(false);
                              router.push(r.href);
                            }}
                          >
                            <Icon />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{r.title}</p>
                              <p className="text-muted-foreground truncate text-xs">{r.subtitle}</p>
                            </div>
                            {r.meta && (
                              <span className="text-muted-foreground shrink-0 text-[11px]">
                                {r.meta}
                              </span>
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    );
                  })}
                  {data && data.meta.total > 0 && (
                    <CommandGroup>
                      <CommandItem
                        value="see-all"
                        onSelect={() => {
                          setOpen(false);
                          router.push(`/search?q=${encodeURIComponent(debounced)}`);
                        }}
                      >
                        <Search /> See all {data.meta.total} results with filters
                      </CommandItem>
                    </CommandGroup>
                  )}
                </>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
