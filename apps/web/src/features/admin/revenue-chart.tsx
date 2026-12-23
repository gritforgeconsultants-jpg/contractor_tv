"use client";
import type { RevenueMonth } from "@ctv/contracts";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatDate, formatMoneyRounded } from "@/lib/format";

const series = [
  { key: "subscriptionCents", label: "Subscriptions", color: "#1f5eff" },
  { key: "platformFeeCents", label: "Platform fees", color: "#059669" },
  { key: "productionCents", label: "Production", color: "#c2570c" },
] as const;
const tick = { fontSize: 12, fill: "#5d6b82" };
const month = (m: string) => formatDate(`${m}-01`, { month: "short" });

export default function RevenueChart({ data }: { data: RevenueMonth[] }) {
  return (
    <>
      <ul className="mb-3 flex flex-wrap gap-x-5 text-sm">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />{" "}
            {s.label}
          </li>
        ))}
      </ul>
      <div
        role="img"
        aria-label="Stacked revenue by month. The table below has every value."
        className="h-64"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="#e7ebf1" />
            <XAxis
              dataKey="month"
              tickFormatter={month}
              tick={tick}
              tickLine={false}
              axisLine={{ stroke: "#c4cddb" }}
            />
            <YAxis
              tickFormatter={(v: number) => `$${formatCompact(v / 100)}`}
              tick={tick}
              tickLine={false}
              axisLine={false}
              width={52}
            />
            <Tooltip
              cursor={{ fill: "#eef1f6" }}
              formatter={(v, name) => [formatMoneyRounded(Number(v)), String(name)]}
              labelFormatter={(m) => month(String(m))}
            />
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="r"
                fill={s.color}
                stroke="#fff"
                strokeWidth={1}
                maxBarSize={24}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
