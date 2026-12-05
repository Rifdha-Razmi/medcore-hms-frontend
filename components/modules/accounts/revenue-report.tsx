"use client";

import { useState } from "react";
import { format, subDays } from "date-fns";
import { IndianRupee, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AreaChartCard,
  BarChartCard,
  CHART_COLORS,
  DonutChart,
  LineChartCard,
} from "@/components/shared/charts";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";
import { INVOICE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS } from "@/constants/status";
import { useRevenueReport } from "@/services/admin";
import { formatCurrency } from "@/lib/format";

const RANGES = [
  { label: "7d", days: 6 },
  { label: "14d", days: 13 },
  { label: "30d", days: 29 },
];

/** Revenue analytics (Admin / Accountant — GET /analytics/revenue?from=&to=). */
export function RevenueReport({ showGrowth = true }: { showGrowth?: boolean }) {
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [from, setFrom] = useState(format(subDays(new Date(), 13), "yyyy-MM-dd"));
  const { data, isLoading, error, refetch, isFetching } = useRevenueReport(from, to);
  const fmt = (v: number) => formatCurrency(v);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => {
          const f = format(subDays(new Date(), r.days), "yyyy-MM-dd");
          const active = from === f && to === format(new Date(), "yyyy-MM-dd");
          return (
            <Button
              key={r.label}
              size="sm"
              variant={active ? "secondary" : "ghost"}
              onClick={() => {
                setFrom(f);
                setTo(format(new Date(), "yyyy-MM-dd"));
              }}
            >
              Last {r.label}
            </Button>
          );
        })}
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
            className="h-8 w-36"
            aria-label="From"
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="date"
            value={to}
            min={from}
            onChange={(e) => e.target.value && setTo(e.target.value)}
            className="h-8 w-36"
            aria-label="To"
          />
        </div>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Billed"
              value={data ? formatCurrency(data.total) : ""}
              icon={Receipt}
              loading={isLoading}
              index={0}
            />
            <StatCard
              label="Collected"
              value={data ? formatCurrency(data.collected) : ""}
              icon={IndianRupee}
              tone="success"
              loading={isLoading}
              index={1}
            />
            <StatCard
              label="Outstanding"
              value={data ? formatCurrency(data.outstanding) : ""}
              icon={Wallet}
              tone="warning"
              loading={isLoading}
              index={2}
            />
            <StatCard
              label="Collection rate"
              value={
                data && data.total ? `${Math.round((data.collected / data.total) * 100)}%` : "—"
              }
              icon={TrendingUp}
              tone="info"
              loading={isLoading}
              index={3}
            />
          </div>
          <SectionCard
            title="Revenue by day"
            description="Collected payments vs amounts billed"
            className={isFetching && !isLoading ? "opacity-80" : undefined}
          >
            {data ? (
              <AreaChartCard
                data={data.byDay}
                series={[
                  { key: "value", name: "Collected", color: CHART_COLORS[0]! },
                  { key: "billed", name: "Billed", color: CHART_COLORS[2]! },
                ]}
                valueFormatter={fmt}
                height={260}
              />
            ) : (
              <Skeleton className="h-[260px]" />
            )}
          </SectionCard>
          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="By department charge" className="lg:col-span-1">
              {data ? (
                <DonutChart
                  data={data.byCategory.map((c, i) => ({
                    name: INVOICE_CATEGORY_LABELS[c.category],
                    value: c.amount,
                    color: CHART_COLORS[i % 5]!,
                  }))}
                  valueFormatter={fmt}
                  height={150}
                />
              ) : (
                <Skeleton className="h-40" />
              )}
            </SectionCard>
            <SectionCard title="By payment method" className="lg:col-span-1">
              {data ? (
                <BarChartCard
                  data={data.byMethod.map((m) => ({
                    label: PAYMENT_METHOD_LABELS[m.method].split(" (")[0]!,
                    value: m.amount,
                  }))}
                  series={[{ key: "value", name: "Collected", color: CHART_COLORS[1]! }]}
                  valueFormatter={fmt}
                  height={190}
                />
              ) : (
                <Skeleton className="h-40" />
              )}
            </SectionCard>
            {showGrowth && (
              <SectionCard
                title="Patient growth"
                description="Registered patients, last 6 months"
                className="lg:col-span-1"
              >
                {data ? (
                  <LineChartCard
                    data={data.patientGrowth}
                    series={[{ key: "value", name: "Patients", color: CHART_COLORS[3]! }]}
                    height={170}
                  />
                ) : (
                  <Skeleton className="h-40" />
                )}
              </SectionCard>
            )}
          </div>
        </>
      )}
    </div>
  );
}
