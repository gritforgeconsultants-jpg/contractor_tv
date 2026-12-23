import type { Metric } from "@ctv/contracts";
import { ProvenanceBadge, cn } from "@ctv/ui";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatMetricValue, formatPercent, metricDelta, type MetricFormat } from "@/lib/format";

interface MetricProps {
  label: string;
  metric: Metric;
  format: MetricFormat;
  /** Which direction is good. Spending more is neither. */
  better?: "up" | "down" | "neutral";
}
function Delta({ metric, better = "up" }: Pick<MetricProps, "metric" | "better">) {
  const d = metricDelta(metric);
  if (d === null || Math.abs(d) < 0.005) return null;
  const good = better === "neutral" ? null : d > 0 === (better === "up");
  const Icon = d > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap",
        good === null ? "text-ink-3" : good ? "text-positive" : "text-critical",
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{d > 0 ? "Up" : "Down"} </span>
      {formatPercent(Math.abs(d), 0)}
      <span className="sr-only"> from the previous period</span>
    </span>
  );
}

export function MetricHeadline({ label, metric, format, better }: MetricProps) {
  const missing = metric.value === null;
  return (
    <div className="min-w-0 px-5 py-4">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-1">
        <span
          className={cn(
            "block font-display font-semibold tracking-tight",
            missing ? "text-lg text-ink-3" : "text-[1.75rem] leading-tight",
          )}
        >
          {formatMetricValue(metric.value, format)}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3">
          <ProvenanceBadge kind={metric.provenance} source={metric.source} note={metric.note} />
          <Delta metric={metric} better={better} />
        </span>
      </dd>
    </div>
  );
}

export function MetricRow({ label, metric, format, better }: MetricProps) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-t border-line py-2 first:border-t-0">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="text-right">
        <span className="flex items-center justify-end gap-2">
          <Delta metric={metric} better={better} />
          <span
            className={cn(
              "text-sm font-semibold tabular-nums",
              metric.value === null && "font-normal text-ink-3",
            )}
          >
            {formatMetricValue(metric.value, format)}
          </span>
        </span>
        <ProvenanceBadge kind={metric.provenance} source={metric.source} note={metric.note} />
      </dd>
    </div>
  );
}
