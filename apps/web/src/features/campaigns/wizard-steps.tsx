"use client";
import {
  AudienceStep,
  BudgetStep,
  CreativeStep,
  GeographyStep,
  ObjectiveStep,
  ServicesStep,
  type AdProvider,
  type CampaignDraftValues,
  type CampaignObjective,
  type CampaignQuote,
  type Creative,
  type Daypart,
} from "@ctv/contracts";
import {
  Badge,
  Button,
  ChoiceCards,
  CheckField,
  Chips,
  Dialog,
  Field,
  Input,
  MoneyInput,
  Notice,
  ProvenanceBadge,
  Segmented,
  Select,
  Skeleton,
  Slider,
  cn,
} from "@ctv/ui";
import { CalendarHeart, CloudLightning, Globe, Megaphone, Phone, Play, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useFormContext, Controller } from "react-hook-form";
import type { z } from "zod";
import { AreaMap } from "@/components/area-map";
import { AreaPicker } from "@/components/area-picker";
import { Async } from "@/components/async";
import { Facts } from "@/components/page";
import { CreativeStatusBadge } from "@/components/status";
import { CommercialFrame, SimplePlayer } from "@/features/studio/player";
import { today } from "@/lib/dates";
import { formatCompact, formatDate, formatMoney, formatPhone, formatRange } from "@/lib/format";
import { areaLabel } from "@/lib/geo";
import { daypartLabel, industryServices, objectiveDescription, objectiveLabel, options } from "@/lib/labels";
import { useAssets, useAudiences, useBusiness, useCreatives, useProviders } from "@/services/queries";

export const STEPS = [
  "Goal",
  "Services and offer",
  "Where to run",
  "Who to reach",
  "Commercial",
  "Budget and dates",
  "Review",
] as const;
/** The same schemas the server applies, one per step. Review has its own confirmation. */
export const STEP_SCHEMAS: (z.ZodType | null)[] = [
  ObjectiveStep,
  ServicesStep,
  GeographyStep,
  AudienceStep,
  CreativeStep,
  BudgetStep,
  null,
];

export type WizardForm = CampaignDraftValues & { targetFrequency: number };
const useWizard = () => useFormContext<WizardForm>();

const objectiveIcon: Record<CampaignObjective, React.ReactNode> = {
  brand_awareness: <Megaphone />,
  phone_calls: <Phone />,
  website_traffic: <Globe />,
  lead_generation: <UserPlus />,
  seasonal_promotion: <CalendarHeart />,
  storm_response: <CloudLightning />,
};

export function GoalStep() {
  const { register, control, formState, setValue, getValues } = useWizard();
  return (
    <div className="space-y-6">
      <Controller
        control={control}
        name="objective"
        render={({ field, fieldState }) => (
          <Field group label="What should this campaign do?" error={fieldState.error && "Choose a goal"}>
            <ChoiceCards
              label="Campaign goal"
              value={field.value}
              onChange={(v) => {
                const old = getValues("objective");
                if (!getValues("name") || (old && getValues("name") === objectiveLabel[old]))
                  setValue("name", objectiveLabel[v], { shouldDirty: true });
                field.onChange(v);
              }}
              options={options(objectiveLabel).map((o) => ({
                value: o.value,
                title: o.label,
                description: objectiveDescription[o.value],
                icon: objectiveIcon[o.value],
              }))}
            />
          </Field>
        )}
      />
      <Field
        label="Campaign name"
        hint="Only your team sees this."
        error={formState.errors.name?.message}
        required
      >
        <Input {...register("name")} className="max-w-md" />
      </Field>
    </div>
  );
}

export function ServicesOfferStep() {
  const { register, control, formState } = useWizard();
  const { errors } = formState;
  const business = useBusiness();
  return (
    <div className="space-y-6">
      <Controller
        control={control}
        name="services"
        render={({ field }) => {
          const all = [
            ...new Set([
              ...(business.data?.services ?? []),
              ...(business.data ? industryServices[business.data.industry] : []),
              ...field.value,
            ]),
          ];
          return (
            <Field
              group
              label="Which services are you advertising?"
              hint="One or two work best. A focused commercial is easier to remember."
              error={errors.services?.message}
            >
              <Chips
                options={all.map((s) => ({ value: s, label: s }))}
                value={field.value}
                onChange={field.onChange}
              />
            </Field>
          );
        }}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="Offer"
          optional
          hint="You must be able to honor it for everyone who sees the ad."
          error={errors.offer?.message}
        >
          <Input {...register("offer")} placeholder="Free roof inspection" />
        </Field>
        <Field label="Call to action" error={errors.callToAction?.message} required>
          <Input {...register("callToAction")} />
        </Field>
        <Field
          label="Landing page"
          hint="Where the QR code goes."
          error={errors.landingPage?.message}
          required
        >
          <Input {...register("landingPage")} inputMode="url" />
        </Field>
        <Field
          label="Tracking phone number"
          hint="A number used only for this campaign. Calls forward to your main line, so every call can be counted."
          error={errors.trackingPhone?.message}
          required
        >
          <Select {...register("trackingPhone")}>
            {[
              ...new Set([
                control._defaultValues.trackingPhone ?? "",
                "(972) 555-0190",
                "(214) 555-0191",
                "(817) 555-0192",
              ]),
            ]
              .filter(Boolean)
              .map((p) => (
                <option key={p} value={p}>
                  {formatPhone(p)}
                </option>
              ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}

/** Drops anything the newly chosen provider cannot do, and says what was dropped. */
export function fitToProvider(
  v: Pick<WizardForm, "include" | "exclude" | "audienceIds" | "dayparts">,
  p: AdProvider,
) {
  const include = v.include.filter((a) => p.capabilities.targeting.includes(a.type));
  const exclude = p.capabilities.exclusions ? v.exclude : [];
  const audienceIds = p.capabilities.audiences ? v.audienceIds : [];
  const dayparts = p.capabilities.dayparting ? v.dayparts : [];
  const dropped = [
    include.length < v.include.length && "some areas",
    exclude.length < v.exclude.length && "exclusions",
    audienceIds.length < v.audienceIds.length && "audiences",
    dayparts.length < v.dayparts.length && "times of day",
  ].filter((x): x is string => Boolean(x));
  return { include, exclude, audienceIds, dayparts, dropped };
}

export function WhereStep() {
  const { watch, setValue, formState } = useWizard();
  const [providerId, include, exclude] = watch(["providerId", "include", "exclude"]);
  const [dropped, setDropped] = useState<string[]>([]);
  const providers = useProviders();
  const set = (k: "include" | "exclude" | "audienceIds" | "dayparts", v: never[]) =>
    setValue(k, v, { shouldDirty: true, shouldValidate: formState.isSubmitted });
  return (
    <Async query={providers}>
      {(list) => {
        const provider = list.find((p) => p.id === providerId);
        return (
          <div className="space-y-6">
            <Field
              group
              label="Advertising provider"
              hint="Each provider sells different channels and supports different targeting."
            >
              <ChoiceCards
                label="Advertising provider"
                value={providerId}
                onChange={(id) => {
                  const next = fitToProvider(
                    watch(),
                    list.find((p) => p.id === id)!,
                  );
                  setValue("providerId", id, { shouldDirty: true });
                  for (const k of ["include", "exclude", "audienceIds", "dayparts"] as const)
                    set(k, next[k] as never[]);
                  setDropped(next.dropped);
                }}
                options={list.map((p) => ({
                  value: p.id,
                  title: p.name,
                  description: `${p.description} From ${formatMoney(p.capabilities.minimumMonthlyMediaCents)} a month.`,
                  disabled: p.status === "down" || p.status === "not_connected",
                }))}
              />
            </Field>
            {dropped.length > 0 && (
              <Notice tone="caution" role="status">
                {provider?.name} does not support everything you had chosen, so we removed:{" "}
                {dropped.join(", ")}.
              </Notice>
            )}
            {provider && (
              <AreaPicker
                include={include}
                exclude={exclude}
                capabilities={provider.capabilities}
                providerName={provider.name}
                error={formState.errors.include?.message}
                onChange={(a) => {
                  set("include", a.include as never[]);
                  set("exclude", a.exclude as never[]);
                }}
              />
            )}
          </div>
        );
      }}
    </Async>
  );
}

const availabilityTone = { available: "positive", limited: "caution", unavailable: "neutral" } as const;
export function WhoStep() {
  const { watch, setValue } = useWizard();
  const [providerId, audienceIds] = watch(["providerId", "audienceIds"]);
  const providers = useProviders();
  const audiences = useAudiences(providerId);
  const provider = providers.data?.find((p) => p.id === providerId);
  if (provider && !provider.capabilities.audiences)
    return (
      <Notice title={`${provider.name} does not offer audience targeting`}>
        Your commercial will be shown to all kinds of households in your area. To narrow it, choose a
        different provider in the previous step.
      </Notice>
    );
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Audiences are optional. Leave them all off to reach every household in your area at the lowest price.
        Each one narrows who sees the ad and raises the rate.
      </p>
      <Async query={audiences}>
        {(list) => (
          <ul className="space-y-3">
            {list.map((a) => {
              const on = audienceIds.includes(a.id);
              const off = a.availability === "unavailable";
              return (
                <li
                  key={a.id}
                  className={cn(
                    "rounded-xl border border-line bg-surface p-4 shadow-panel",
                    on && "border-brand ring-1 ring-brand",
                    off && "bg-canvas",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <CheckField
                      checked={on}
                      disabled={off}
                      label={a.name}
                      hint={a.description}
                      onCheckedChange={(v) =>
                        setValue(
                          "audienceIds",
                          v ? [...audienceIds, a.id] : audienceIds.filter((x) => x !== a.id),
                          { shouldDirty: true },
                        )
                      }
                    />
                    <Badge tone={availabilityTone[a.availability]}>
                      {
                        { available: "Available", limited: "Limited", unavailable: "Not available" }[
                          a.availability
                        ]
                      }
                    </Badge>
                  </div>
                  <dl className="mt-3 grid gap-x-6 gap-y-2 pl-8 text-[0.8125rem] sm:grid-cols-3">
                    <div>
                      <dt className="text-ink-3">Market reach</dt>
                      <dd className="font-medium">
                        {a.estimatedReach.value === null
                          ? "Unknown"
                          : `${formatCompact(a.estimatedReach.value)} homes`}{" "}
                        <ProvenanceBadge
                          kind={a.estimatedReach.provenance}
                          source={a.estimatedReach.source}
                          note={a.estimatedReach.note}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">Data source</dt>
                      <dd className="font-medium">{a.dataSource}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-3">Added cost</dt>
                      <dd className="font-medium">
                        {a.cpmSurchargeCents ? `${formatMoney(a.cpmSurchargeCents)} per 1,000 views` : "None"}
                      </dd>
                    </div>
                  </dl>
                  {a.restrictions.length > 0 && (
                    <ul className="mt-3 list-disc space-y-0.5 pl-12 text-[0.8125rem] text-ink-2">
                      {a.restrictions.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Async>
    </div>
  );
}

export function CommercialStep({ draftId }: { draftId: string }) {
  const { watch, setValue, formState } = useWizard();
  const [creativeId, providerId] = watch(["creativeId", "providerId"]);
  const creatives = useCreatives();
  const assets = useAssets();
  const provider = useProviders().data?.find((p) => p.id === providerId);
  const [preview, setPreview] = useState<Creative | null>(null);
  const returnTo = `?campaign=${draftId}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-lg text-sm text-ink-2">
          Choose a commercial you have approved. Your draft is saved, so you can make a new one and come back.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link href={`/studio/new${returnTo}&from=upload`}>Upload a commercial</Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/studio/new${returnTo}&from=template`}>Start from a template</Link>
          </Button>
          <Button asChild size="sm">
            <Link href={`/studio/new${returnTo}&from=ai`}>
              <Plus /> Create with AI
            </Link>
          </Button>
        </div>
      </div>
      {formState.errors.creativeId && (
        <Notice tone="critical" role="alert">
          {formState.errors.creativeId.message}
        </Notice>
      )}
      <Async query={creatives}>
        {(list) => {
          if (!list.length)
            return (
              <Notice title="You do not have a commercial yet">
                Use one of the buttons above to make your first.
              </Notice>
            );
          return (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => {
                const wrongLength =
                  provider && !provider.capabilities.creativeDurations.includes(c.durationSec);
                const reason =
                  c.status !== "approved"
                    ? "Approve this in the studio before using it."
                    : wrongLength
                      ? `${provider.name} does not accept ${c.durationSec}-second commercials.`
                      : null;
                const on = c.id === creativeId;
                return (
                  <li
                    key={c.id}
                    className={cn(
                      "flex flex-col rounded-xl border border-line bg-surface p-3 shadow-panel",
                      on && "border-brand ring-1 ring-brand",
                    )}
                  >
                    <CommercialFrame
                      creative={c}
                      assets={assets.data}
                      className={reason ? "opacity-60" : ""}
                    />
                    <p className="mt-3 text-sm font-semibold">{c.name}</p>
                    <p className="mt-1 flex items-center gap-2 text-[0.8125rem] text-ink-3">
                      <CreativeStatusBadge status={c.status} /> {c.durationSec} seconds
                    </p>
                    {reason && <p className="mt-2 text-[0.8125rem] text-caution">{reason}</p>}
                    <div className="mt-auto flex gap-2 pt-3">
                      {reason ? (
                        <Button asChild variant="secondary" size="sm" className="flex-1">
                          <Link href={`/studio/${c.id}${returnTo}`}>Open in studio</Link>
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant={on ? "primary" : "secondary"}
                          aria-pressed={on}
                          className="flex-1"
                          onClick={() =>
                            setValue("creativeId", c.id, { shouldDirty: true, shouldValidate: true })
                          }
                        >
                          {on ? "Selected" : "Use this"}
                          <span className="sr-only">: {c.name}</span>
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setPreview(c)}>
                        <Play /> Watch<span className="sr-only"> {c.name}</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Async>
      <Dialog
        open={Boolean(preview)}
        onOpenChange={() => setPreview(null)}
        title={preview?.name}
        className="max-w-3xl"
      >
        {preview && <SimplePlayer creative={preview} assets={assets.data} />}
      </Dialog>
    </div>
  );
}

export function BudgetDatesStep({ quote }: { quote: React.ReactNode }) {
  const { control, register, watch, setValue, formState } = useWizard();
  const { errors } = formState;
  const [providerId, budgetType, startDate, frequency] = watch([
    "providerId",
    "budgetType",
    "startDate",
    "targetFrequency",
  ]);
  const provider = useProviders().data?.find((p) => p.id === providerId);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <div>
          <p className="mb-1.5 text-sm font-semibold">Budget type</p>
          <Segmented
            label="Budget type"
            value={budgetType}
            onChange={(v) => setValue("budgetType", v, { shouldDirty: true })}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "total", label: "Total for the campaign" },
            ]}
          />
        </div>
        <Controller
          control={control}
          name="mediaBudgetCents"
          render={({ field }) => (
            <Field
              label={budgetType === "monthly" ? "Monthly advertising spend" : "Total advertising spend"}
              hint={`Pays for ad time only. Fees are listed separately.${provider ? ` ${provider.name} starts at ${formatMoney(provider.capabilities.minimumMonthlyMediaCents)} a month.` : ""}`}
              error={errors.mediaBudgetCents?.message}
              required
            >
              <MoneyInput
                value={field.value || null}
                onChange={(v) => field.onChange(v ?? 0)}
                className="max-w-52"
              />
            </Field>
          )}
        />
        <div className="grid max-w-lg gap-5 sm:grid-cols-2">
          <Field
            label="Start date"
            hint={
              provider
                ? `Allow ${provider.capabilities.reviewBusinessDays} business days for review.`
                : undefined
            }
            error={errors.startDate?.message}
            required
          >
            <Input type="date" min={today()} {...register("startDate")} />
          </Field>
          <Field
            label="End date"
            optional={budgetType === "monthly"}
            hint={budgetType === "monthly" ? "Leave blank to run until you pause it." : undefined}
            error={errors.endDate?.message}
          >
            <Input
              type="date"
              min={startDate}
              {...register("endDate", { setValueAs: (v: string | null) => v || null })}
            />
          </Field>
        </div>
        {provider?.capabilities.dayparting ? (
          <Controller
            control={control}
            name="dayparts"
            render={({ field }) => (
              <Field
                group
                label="Times of day"
                hint="Leave all off to run any time, which usually costs the least."
              >
                <Chips<Daypart>
                  options={options(daypartLabel)}
                  value={field.value}
                  onChange={field.onChange}
                />
              </Field>
            )}
          />
        ) : (
          <Notice>
            {provider?.name ?? "This provider"} does not support choosing times of day. Your commercial can
            run at any hour.
          </Notice>
        )}
        <div className="max-w-lg">
          <div className="flex justify-between text-sm">
            <span className="font-semibold">Forecast setting: times each home sees it</span>
            <span className="tabular-nums">{frequency}</span>
          </div>
          <Slider
            label="Average times each home sees the ad"
            min={1}
            max={12}
            value={[frequency]}
            onValueChange={([v]) => setValue("targetFrequency", v!)}
          />
          <p className="text-[0.8125rem] text-ink-3">
            This changes the reach forecast, not the price. A lower number spreads the budget over more homes.
          </p>
        </div>
      </div>
      <div className="xl:sticky xl:top-6">{quote}</div>
    </div>
  );
}

export function QuotePanel({
  quote,
  loading,
  error,
}: {
  quote?: CampaignQuote;
  loading: boolean;
  error?: string;
}) {
  if (error) return <Notice tone="critical">{error}</Notice>;
  if (!quote)
    return loading ? (
      <Skeleton className="h-96" />
    ) : (
      <Notice>Add an area, a budget and a start date to see your price and forecast.</Notice>
    );
  return (
    <section
      aria-label="Price and forecast"
      aria-busy={loading}
      className={cn(
        "rounded-xl border border-line bg-surface shadow-panel transition-opacity",
        loading && "opacity-60",
      )}
    >
      <div className="p-5">
        <h2 className="text-[0.9375rem] font-semibold">What you pay</h2>
        <dl className="mt-3 space-y-2.5 text-sm">
          {quote.lines.map((l) => (
            <div key={l.kind} className="flex justify-between gap-4">
              <dt>
                {l.label}
                <span className="block text-[0.8125rem] text-ink-3">{l.detail}</span>
              </dt>
              <dd className="font-medium tabular-nums">{formatMoney(l.amountCents)}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-semibold">
              {quote.billingPeriod === "month" ? "Total per month" : "Campaign total"}
            </dt>
            <dd className="font-display text-xl font-semibold">{formatMoney(quote.totalCents)}</dd>
          </div>
        </dl>
      </div>
      <div className="border-t border-line bg-canvas/60 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[0.9375rem] font-semibold">What to expect</h2>
          <ProvenanceBadge kind="estimated" note="A forecast. Actual delivery will differ." />
        </div>
        <Facts
          className="mt-1"
          items={[
            [
              `Impressions${quote.billingPeriod === "month" ? " a month" : ""}`,
              formatRange(quote.impressions),
            ],
            ["Homes reached", formatRange(quote.reach)],
            [
              "Cost per 1,000 views (CPM)",
              `${formatMoney(quote.cpmCents.low)} to ${formatMoney(quote.cpmCents.high)}`,
            ],
          ]}
        />
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[0.8125rem] text-ink-3">
          {quote.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
      {quote.warnings.map((w) => (
        <Notice key={w} tone="caution" className="rounded-none border-x-0 border-b-0 last:rounded-b-xl">
          {w}
        </Notice>
      ))}
    </section>
  );
}

interface ReviewProps {
  quote: React.ReactNode;
  terms: boolean;
  rights: boolean;
  onTerms: (v: boolean) => void;
  onRights: (v: boolean) => void;
  showErrors: boolean;
  onEdit: (step: number) => void;
}
export function ReviewStep({ quote, terms, rights, onTerms, onRights, showErrors, onEdit }: ReviewProps) {
  const v = useWizard().watch();
  const creative = useCreatives().data?.find((c) => c.id === v.creativeId);
  const assets = useAssets();
  const provider = useProviders().data?.find((p) => p.id === v.providerId);
  const audiences = useAudiences(v.providerId);
  const edit = (step: number, label: string) => (
    <Button variant="link" size="sm" onClick={() => onEdit(step)}>
      Edit<span className="sr-only"> {label}</span>
    </Button>
  );
  const section = (step: number, title: string, items: [string, React.ReactNode][]) => (
    <section className="rounded-xl border border-line bg-surface px-5 py-3 shadow-panel">
      <div className="flex items-center justify-between">
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        {edit(step, title.toLowerCase())}
      </div>
      <Facts items={items} />
    </section>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        {creative && (
          <section className="rounded-xl border border-line bg-surface p-5 shadow-panel">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[0.9375rem] font-semibold">{creative.name}</h2>
              {edit(4, "commercial")}
            </div>
            <SimplePlayer creative={creative} assets={assets.data} />
          </section>
        )}
        {section(0, "Campaign", [
          ["Name", v.name],
          ["Goal", v.objective ? objectiveLabel[v.objective] : "Not chosen"],
        ])}
        {section(1, "Services and offer", [
          ["Services", v.services.join(", ")],
          ["Offer", v.offer || "None"],
          ["Call to action", v.callToAction],
          ["Landing page", v.landingPage],
          ["Tracking number", formatPhone(v.trackingPhone)],
        ])}
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel">
          <div className="px-5 py-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[0.9375rem] font-semibold">Where it runs</h2>
              {edit(2, "areas")}
            </div>
            <Facts
              items={[
                ["Provider", provider?.name],
                ["Areas", v.include.map(areaLabel).join(", ")],
                ...(v.exclude.length
                  ? [["Excluded", v.exclude.map(areaLabel).join(", ")] as [string, string]]
                  : []),
              ]}
            />
          </div>
          <AreaMap include={v.include} exclude={v.exclude} className="h-72" />
        </div>
        {section(3, "Who sees it", [
          [
            "Audiences",
            v.audienceIds.map((id) => audiences.data?.find((a) => a.id === id)?.name ?? "…").join(", ") ||
              "Everyone in the area",
          ],
        ])}
        {section(5, "Budget and dates", [
          [
            "Advertising spend",
            `${formatMoney(v.mediaBudgetCents)} ${v.budgetType === "monthly" ? "a month" : "total"}`,
          ],
          [
            "Dates",
            v.startDate
              ? `${formatDate(v.startDate)} to ${v.endDate ? formatDate(v.endDate) : "no end date"}`
              : "Not set",
          ],
          ["Times", v.dayparts.length ? v.dayparts.map((d) => daypartLabel[d]).join("; ") : "All day"],
        ])}
      </div>
      <div className="space-y-4 xl:sticky xl:top-6">
        {quote}
        <div className="space-y-4 rounded-xl border border-line bg-surface p-5 shadow-panel">
          <CheckField
            checked={terms}
            onCheckedChange={onTerms}
            label={
              <>
                I accept the{" "}
                <Link href="/terms" target="_blank" className="text-brand underline">
                  advertising terms
                </Link>
              </>
            }
            hint="You are charged as ads run, not today."
            error={showErrors && !terms ? "Accept the advertising terms to continue" : undefined}
          />
          <CheckField
            checked={rights}
            onCheckedChange={onRights}
            label="I have the right to use everything in this commercial"
            hint="Photos, video, music, logos, and permission from anyone shown."
            error={showErrors && !rights ? "Confirm your rights to continue" : undefined}
          />
        </div>
        <Notice title="What happens next">
          Our team reviews it first. Then the provider reviews it and confirms a schedule. It is not on air
          until the provider says so, and you will see each step.
        </Notice>
      </div>
    </div>
  );
}
