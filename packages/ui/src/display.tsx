"use client";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, ChevronDown, CircleAlert, CircleCheck, Info, RotateCw, TriangleAlert } from "lucide-react";
import { Accordion as A, Tabs as TabsPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./cn";
import { Tooltip } from "./overlay";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("min-w-0 rounded-xl border border-line bg-surface shadow-panel", className)}
      {...props}
    />
  );
}
export function PanelHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4 pb-3", className)}
    >
      <div className="min-w-0">
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-[0.8125rem] text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const badge = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-subtle text-ink-2",
        brand: "bg-brand-soft text-brand-hover",
        positive: "bg-positive-soft text-positive",
        caution: "bg-caution-soft text-caution",
        critical: "bg-critical-soft text-critical",
        navy: "bg-navy-950 text-white",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);
export type Tone = NonNullable<VariantProps<typeof badge>["tone"]>;
export function Badge({ className, tone, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}

export type ProvenanceKind = "actual" | "estimated" | "modeled" | "unavailable";
const provenance: Record<ProvenanceKind, { label: string; meaning: string }> = {
  actual: { label: "Actual", meaning: "Counted by a system of record." },
  estimated: { label: "Estimated", meaning: "A forecast or provider estimate, not an exact count." },
  modeled: { label: "Modeled", meaning: "Calculated from partial signals. Treat it as directional." },
  unavailable: { label: "Unavailable", meaning: "This data does not exist yet." },
};
/** Shape carries the meaning as well as the word: solid, hollow, half and dash. */
export function ProvenanceIcon({ kind }: { kind: ProvenanceKind }) {
  return (
    <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden="true">
      {kind === "unavailable" ? (
        <path d="M1.5 5h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <>
          <circle
            cx="5"
            cy="5"
            r="3.7"
            fill={kind === "actual" ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.4"
          />
          {kind === "modeled" && <path d="M5 1.3a3.7 3.7 0 0 1 0 7.4Z" fill="currentColor" />}
        </>
      )}
    </svg>
  );
}
export function ProvenanceBadge({
  kind,
  source,
  note,
}: {
  kind: ProvenanceKind;
  source?: string;
  note?: string;
}) {
  const p = provenance[kind];
  return (
    <Tooltip
      content={
        <>
          <strong className="font-semibold">{p.label}.</strong> {note ?? p.meaning}
          {source && <span className="mt-1 block text-navy-200">Source: {source}</span>}
        </>
      }
    >
      <button
        type="button"
        className="-mx-1 inline-flex min-h-6 cursor-help! items-center gap-1 rounded px-1 text-xs font-medium text-ink-3 hover:text-ink"
      >
        <ProvenanceIcon kind={kind} />
        {p.label}
      </button>
    </Tooltip>
  );
}
export function ProvenanceLegend({ className }: { className?: string }) {
  return (
    <dl className={cn("flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-3", className)}>
      {(Object.keys(provenance) as ProvenanceKind[]).map((k) => (
        <div key={k} className="flex items-center gap-1.5">
          <ProvenanceIcon kind={k} />
          <dt className="font-semibold text-ink-2">{provenance[k].label}</dt>
          <dd>{provenance[k].meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

const noticeIcon = { info: Info, success: CircleCheck, caution: TriangleAlert, critical: CircleAlert };
const noticeStyle = {
  info: "border-brand-line bg-brand-soft [&>svg]:text-brand",
  success: "border-positive/25 bg-positive-soft [&>svg]:text-positive",
  caution: "border-caution-mark/35 bg-caution-soft [&>svg]:text-caution",
  critical: "border-critical/30 bg-critical-soft [&>svg]:text-critical",
};
export function Notice({
  tone = "info",
  title,
  children,
  action,
  className,
  ...props
}: { tone?: keyof typeof noticeIcon; title?: ReactNode; action?: ReactNode } & Omit<
  ComponentProps<"div">,
  "title"
>) {
  const Icon = noticeIcon[tone];
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border px-4 py-3 text-sm",
        noticeStyle[tone],
        className,
      )}
      {...props}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-60 text-ink-2">
        {title && <p className="font-semibold text-ink">{title}</p>}
        {children}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {icon && <span className="mb-3 text-ink-3 [&_svg]:size-7 [&_svg]:stroke-[1.5]">{icon}</span>}
      <p className="font-display font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <CircleAlert className="mb-3 size-7 stroke-[1.5] text-critical" aria-hidden="true" />
      <p className="font-display font-semibold">We could not load this</p>
      <p className="mt-1 max-w-sm text-sm text-ink-2">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          <RotateCw /> Try again
        </Button>
      )}
    </div>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-line/80", className)} aria-hidden="true" />;
}

export function Meter({
  value,
  max = 100,
  label,
  tone = "brand",
  marker,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: "brand" | "positive" | "caution" | "critical";
  /** Optional reference position on the same scale. */ marker?: number;
  className?: string;
}) {
  const pct = (n: number) => `${Math.min(100, Math.max(0, max ? (n / max) * 100 : 0))}%`;
  const fill = {
    brand: "bg-brand",
    positive: "bg-positive-mark",
    caution: "bg-caution-mark",
    critical: "bg-critical",
  }[tone];
  const track = {
    brand: "bg-[#d5e1ff]",
    positive: "bg-[#cdeadf]",
    caution: "bg-[#f6e3c0]",
    critical: "bg-[#f7cfcb]",
  }[tone];
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuetext={`${Math.round(max ? (value / max) * 100 : 0)}%`}
      className={cn("relative h-2 rounded-full", track, className)}
    >
      <div className={cn("h-full rounded-full", fill)} style={{ width: pct(value) }} />
      {marker !== undefined && (
        <span className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: pct(marker) }} />
      )}
    </div>
  );
}

export function Table({ className, caption, ...props }: ComponentProps<"table"> & { caption: string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table
        className={cn(
          "w-full text-left text-sm [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_th]:px-3 [&_th]:py-2.5 [&_th:first-child]:pl-5 [&_th:last-child]:pr-5 [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:whitespace-nowrap [&_thead_th]:text-ink-3 [&_thead_tr]:border-t [&_thead_tr]:border-line [&_thead_tr]:bg-canvas",
          className,
        )}
        {...props}
      >
        <caption className="sr-only">{caption}</caption>
        {props.children}
      </table>
    </div>
  );
}

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;
export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("flex gap-5 overflow-x-auto border-b border-line", className)}
      {...props}
    />
  );
}
export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "-mb-px flex min-h-10 items-center gap-2 border-b-2 border-transparent text-sm font-semibold whitespace-nowrap text-ink-3 -outline-offset-2 hover:text-ink data-[state=active]:border-brand data-[state=active]:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** Compact single choice for view switches and filters. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex rounded-lg border border-line bg-subtle p-0.5", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 text-[0.8125rem] font-semibold whitespace-nowrap text-ink-2 hover:text-ink [&_svg]:size-4",
            value === o.value && "bg-surface text-ink shadow-panel",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Accordion({
  items,
  className,
}: {
  items: { title: string; body: ReactNode }[];
  className?: string;
}) {
  return (
    <A.Root type="multiple" className={cn("divide-y divide-line border-y border-line", className)}>
      {items.map((i) => (
        <A.Item key={i.title} value={i.title}>
          <A.Header>
            <A.Trigger className="group flex w-full items-center justify-between gap-4 py-4 text-left font-sans text-[1.0625rem] font-semibold">
              {i.title}
              <ChevronDown
                className="size-5 shrink-0 text-ink-3 transition-transform group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </A.Trigger>
          </A.Header>
          <A.Content className="animate-in-fade pr-9 pb-5 leading-relaxed text-ink-2">{i.body}</A.Content>
        </A.Item>
      ))}
    </A.Root>
  );
}

interface StepperProps {
  steps: string[];
  current: number;
  /** Highest step the user may jump to. */
  reachable: number;
  onSelect: (index: number) => void;
}
export function Stepper({ steps, current, reachable, onSelect }: StepperProps) {
  return (
    <nav aria-label="Progress">
      <div className="lg:hidden">
        <p className="text-sm font-semibold">
          Step {current + 1} of {steps.length}: {steps[current]}
        </p>
        <Meter className="mt-2 h-1.5" value={current + 1} max={steps.length} label="Steps completed" />
      </div>
      <ol className="hidden gap-1 lg:block">
        {steps.map((s, i) => {
          const done = i < current;
          return (
            <li key={s}>
              <button
                type="button"
                disabled={i > reachable}
                aria-current={i === current ? "step" : undefined}
                onClick={() => onSelect(i)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-ink-2 hover:bg-subtle disabled:cursor-not-allowed disabled:text-ink-3 disabled:hover:bg-transparent",
                  i === current && "bg-brand-soft font-semibold text-ink hover:bg-brand-soft",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-xs font-semibold tabular-nums",
                    i === current && "border-brand bg-brand text-white",
                    done && "border-brand bg-surface text-brand",
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
                </span>
                {s}
                {done && <span className="sr-only">(completed)</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
