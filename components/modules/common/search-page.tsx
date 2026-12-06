"use client";

import Link from "next/link";
import { useMemo } from "react";
import { FileHeart, Pill, Search, Stethoscope } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { useListParams } from "@/hooks/use-list-params";
import { useGlobalSearch } from "@/services/notifications";

const ICON = { patients: FileHeart, doctors: Stethoscope, medicines: Pill };

/** Global search with entity filters and pagination (PRD §02 Week 4). */
export function SearchPage() {
  const defaults = useMemo(() => ({ q: "", entity: "all" }), []);
  const { params, page, set } = useListParams(defaults);
  const query = useGlobalSearch({
    q: params.q,
    entity: params.entity === "all" ? undefined : params.entity,
    page,
    limit: 12,
  });
  return (
    <div>
      <PageHeader title="Search" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={params.q}
          onChange={(q) => set({ q })}
          placeholder="Name, MRN, phone, specialisation, medicine…"
          className="sm:w-96"
          autoFocus
        />
        <FilterTabs
          value={params.entity}
          onChange={(entity) => set({ entity })}
          options={[
            { value: "all", label: "All" },
            { value: "patients", label: "Patients" },
            { value: "doctors", label: "Doctors" },
            { value: "medicines", label: "Medicines" },
          ]}
        />
      </div>
      <Card className="overflow-hidden">
        {params.q.trim().length < 2 ? (
          <EmptyState
            icon={Search}
            title="Start typing to search"
            description="At least 2 characters."
          />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.isLoading ? (
          <ListSkeleton />
        ) : query.data?.data.length ? (
          <>
            <ul className="divide-y">
              {query.data.data.map((r) => {
                const Icon = ICON[r.entity];
                return (
                  <li key={`${r.entity}-${r.id}`}>
                    <Link
                      href={r.href}
                      className="hover:bg-muted/50 flex items-center gap-3 px-4 py-3"
                    >
                      <span className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-md">
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.title}</span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {r.subtitle}
                        </span>
                      </span>
                      {r.meta && (
                        <span className="text-muted-foreground hidden shrink-0 text-xs sm:block">
                          {r.meta}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination meta={query.data.meta} onPageChange={(p) => set({ page: String(p) })} />
          </>
        ) : (
          <EmptyState
            icon={Search}
            title="No results"
            description={`Nothing matches “${params.q}”.`}
          />
        )}
      </Card>
    </div>
  );
}
