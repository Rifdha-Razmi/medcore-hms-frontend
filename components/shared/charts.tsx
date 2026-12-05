"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompact } from "@/lib/format";

/** All charts are client components (PRD §09 hint) using theme tokens for colour. */

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };
const grid = { stroke: "var(--border)", strokeDasharray: "3 3" };

function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
  valueFormatter?: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      {label && <p className="mb-1 font-medium">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-muted-foreground flex items-center gap-1.5">
          <span className="size-2 rounded-sm" style={{ background: p.color }} />
          {p.name}:{" "}
          <span className="text-foreground font-medium tabular-nums">
            {valueFormatter ? valueFormatter(p.value ?? 0) : p.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export interface SeriesDef {
  key: string;
  name: string;
  color: string;
}

export function BarChartCard({
  data,
  series,
  height = 240,
  stacked,
  valueFormatter,
  xKey = "label",
}: {
  data: Record<string, string | number>[];
  series: SeriesDef[];
  height?: number;
  stacked?: boolean;
  valueFormatter?: (v: number) => string;
  xKey?: string;
}) {
  return (
    <div
      style={{ height }}
      role="img"
      aria-label={`Bar chart of ${series.map((s) => s.name).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          barCategoryGap="22%"
        >
          <CartesianGrid vertical={false} {...grid} />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} />
          <YAxis
            tick={axis}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tickFormatter={(v) => (valueFormatter ? formatCompact(v) : v)}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<ChartTooltip valueFormatter={valueFormatter} />}
          />
          {series.length > 1 && (
            <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          )}
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              fill={s.color}
              stackId={stacked ? "a" : undefined}
              radius={stacked && i < series.length - 1 ? [0, 0, 0, 0] : [3, 3, 0, 0]}
              maxBarSize={36}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaChartCard({
  data,
  series,
  height = 240,
  valueFormatter,
}: {
  data: Record<string, string | number>[];
  series: SeriesDef[];
  height?: number;
  valueFormatter?: (v: number) => string;
}) {
  return (
    <div
      style={{ height }}
      role="img"
      aria-label={`Area chart of ${series.map((s) => s.name).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} {...grid} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis
            tick={axis}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatCompact(v)}
          />
          <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          {series.length > 1 && (
            <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          )}
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#grad-${s.key})`}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LineChartCard({
  data,
  series,
  height = 220,
  valueFormatter,
}: {
  data: Record<string, string | number>[];
  series: SeriesDef[];
  height?: number;
  valueFormatter?: (v: number) => string;
}) {
  return (
    <div
      style={{ height }}
      role="img"
      aria-label={`Line chart of ${series.map((s) => s.name).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} {...grid} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis
            tick={axis}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tickFormatter={(v) => formatCompact(v)}
          />
          <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              dot={{ r: 2.5 }}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({
  data,
  height = 200,
  valueFormatter,
}: {
  data: { name: string; value: number; color: string }[];
  height?: number;
  valueFormatter?: (v: number) => string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div
        style={{ height, width: height }}
        className="shrink-0"
        role="img"
        aria-label="Donut chart"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full space-y-1.5 text-xs">
        {data.map((d) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: d.color }} />
              {d.name}
            </span>
            <span className="font-medium tabular-nums">
              {valueFormatter ? valueFormatter(d.value) : d.value}
              <span className="text-muted-foreground ml-1.5">
                {total ? Math.round((d.value / total) * 100) : 0}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
