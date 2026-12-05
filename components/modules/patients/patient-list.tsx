"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { FileHeart, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { Can } from "@/components/shared/role-guard";
import { useAuth } from "@/hooks/use-auth";
import { useListParams } from "@/hooks/use-list-params";
import { usePatients } from "@/services/clinical";
import { ageFromDob, formatDate, fullName, titleCase } from "@/lib/format";
import { Role, type Patient } from "@/types";

export function PatientList() {
  const { user } = useAuth();
  const router = useRouter();
  const isDoctor = user?.role === Role.DOCTOR;
  const defaults = useMemo(
    () => ({ search: "", scope: isDoctor ? "mine" : "all", gender: "" }),
    [isDoctor],
  );
  const { params, page, set } = useListParams(defaults);
  const q = usePatients({
    search: params.search,
    mine: params.scope === "mine" ? true : undefined,
    gender: params.gender || undefined,
    page,
    limit: 15,
  });

  const columns: Column<Patient>[] = [
    {
      key: "name",
      header: "Patient",
      cell: (p) => (
        <PersonCell name={fullName(p)} sub={<span className="font-mono">{p.mrn}</span>} />
      ),
    },
    {
      key: "age",
      header: "Age / Sex",
      cell: (p) => `${ageFromDob(p.dateOfBirth)} · ${titleCase(p.gender)[0]}`,
      hideBelow: "sm",
    },
    {
      key: "phone",
      header: "Phone",
      cell: (p) => <span className="text-muted-foreground whitespace-nowrap">{p.phone}</span>,
      hideBelow: "md",
    },
    { key: "blood", header: "Blood", cell: (p) => p.bloodGroup ?? "—", hideBelow: "lg" },
    {
      key: "flags",
      header: "Alerts",
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.allergies.slice(0, 2).map((a) => (
            <Badge key={a} variant="critical">
              {a}
            </Badge>
          ))}
          {p.chronicConditions.slice(0, 1).map((c) => (
            <Badge key={c} variant="outline">
              {c}
            </Badge>
          ))}
        </div>
      ),
      hideBelow: "md",
    },
    {
      key: "last",
      header: "Last visit",
      cell: (p) => (
        <span className="text-muted-foreground whitespace-nowrap">
          {p.lastVisitAt ? formatDate(p.lastVisitAt) : "—"}
        </span>
      ),
      hideBelow: "sm",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Patients"
        actions={
          <Can permission="patient:register">
            <Button asChild>
              <Link href="/reception/patients/new">
                <UserPlus /> Register patient
              </Link>
            </Button>
          </Can>
        }
      />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {isDoctor && (
            <FilterTabs
              value={params.scope}
              onChange={(scope) => set({ scope })}
              options={[
                { value: "mine", label: "My patients" },
                { value: "all", label: "All patients" },
              ]}
            />
          )}
          <FilterTabs
            value={params.gender || "any"}
            onChange={(g) => set({ gender: g === "any" ? undefined : g })}
            options={[
              { value: "any", label: "Any sex" },
              { value: "FEMALE", label: "Female" },
              { value: "MALE", label: "Male" },
            ]}
          />
        </div>
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Name, MRN or phone"
        />
      </div>
      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(p) => p.id}
          onRowClick={(p) => router.push(`/patients/${p.id}`)}
          empty={{
            title: "No patients found",
            description: params.search ? `Nothing matches “${params.search}”.` : undefined,
            icon: FileHeart,
          }}
        />
      </Card>
    </div>
  );
}
