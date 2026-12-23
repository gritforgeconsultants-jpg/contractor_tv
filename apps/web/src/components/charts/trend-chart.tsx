"use client";
import type { DailyPoint } from "@ctv/contracts";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompact, formatMoneyRounded, formatNumber, formatShortDate } from "@/lib/format";

export interface Series {
  key: Exclude<keyof DailyPoint, "date">;
  label: string;
  color: string;
}
interface TrendChartProps {
  data: DailyPoint[];
  series: Series[];
  money?: boolean;
  label: string;
}
const axis = { fontSize: 12, fill: "#5d6b82" };

/** Counts are bars. A continuous flow is one filled line. Never two scales on one chart. */
export default function TrendChart({ data, series, money, label }: TrendChartProps) {
  const tick = (v: number) => (money ? `$${formatCompact(v / 100)}` : formatCompact(v));
  const full = (v: number) => (money ? formatMoneyRounded(v) : formatNumber(v));
  const shared = (
    <>
      <CartesianGrid vertical={false} stroke="#e7ebf1" />
      <XAxis
        dataKey="date"
        tickFormatter={formatShortDate}
        tick={axis}
        tickLine={false}
        axisLine={{ stroke: "#c4cddb" }}
        minTickGap={44}
      />
      <YAxis
        tickFormatter={tick}
        tick={axis}
        tickLine={false}
        axisLine={false}
        width={48}
        allowDecimals={false}
      />
      <Tooltip
        cursor={series.length > 1 ? { fill: "#eef1f6" } : { stroke: "#8592a8" }}
        content={({ active, payload, label: date }) =>
          active && payload?.length ? (
            <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[0.8125rem] shadow-raised">
              <p className="mb-1 text-ink-3">{formatShortDate(String(date))}</p>
              {series.map((s) => (
                <p key={s.key} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  <strong className="font-semibold tabular-nums">
                    {full((payload[0]!.payload as DailyPoint)[s.key])}
                  </strong>{" "}
                  {s.label}
                </p>
              ))}
            </div>
          ) : null
        }
      />
    </>
  );
  return (
    <div role="img" aria-label={label} className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        {series.length > 1 ? (
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            barGap={2}
            accessibilityLayer={false}
          >
            {shared}
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                fill={s.color}
                maxBarSize={14}
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            {shared}
            {series.map((s) => (
              <Area
                key={s.key}
                dataKey={s.key}
                type="monotone"
                stroke={s.color}
                strokeWidth={2}
                fill={s.color}
                fillOpacity={0.1}
                isAnimationActive={false}
                activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
              />
            ))}
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
