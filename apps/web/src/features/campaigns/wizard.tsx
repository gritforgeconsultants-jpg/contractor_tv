"use client";
import { WebUrl, type CampaignDraft, type QuoteInput } from "@ctv/contracts";
import { Button, ErrorState, Notice, Stepper } from "@ctv/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch, type Path } from "react-hook-form";
import { Async } from "@/components/async";
import { PageHeader } from "@/components/page";
import { SaveStatus } from "@/components/save-status";
import { useAutosave } from "@/lib/use-autosave";
import { api } from "@/services";
import { errorMessage, keys, useAction, useQuote } from "@/services/queries";
import {
  BudgetDatesStep,
  CommercialStep,
  GoalStep,
  QuotePanel,
  ReviewStep,
  STEPS,
  STEP_SCHEMAS,
  ServicesOfferStep,
  WhereStep,
  WhoStep,
  type WizardForm,
} from "./wizard-steps";

/** Issues for one step, keyed by field. Empty means the step is complete. */
export function stepErrors(step: number, values: WizardForm): Record<string, string> {
  const result = STEP_SCHEMAS[step]?.safeParse(values);
  if (!result || result.success) return {};
  const out: Record<string, string> = {};
  for (const i of result.error.issues) out[String(i.path[0])] ??= i.message;
  return out;
}
export function firstIncompleteStep(values: WizardForm): number {
  for (let i = 0; i < STEPS.length - 1; i++) if (Object.keys(stepErrors(i, values)).length) return i;
  return STEPS.length - 1;
}
export function quoteInput(v: WizardForm): QuoteInput | null {
  if (!v.include.length || !v.mediaBudgetCents || !v.startDate || !v.providerId) return null;
  if (v.endDate && v.endDate <= v.startDate) return null;
  const {
    providerId,
    include,
    exclude,
    audienceIds,
    budgetType,
    mediaBudgetCents,
    startDate,
    endDate,
    dayparts,
    creativeId,
    targetFrequency,
  } = v;
  return {
    providerId,
    include,
    exclude,
    audienceIds,
    budgetType,
    mediaBudgetCents,
    startDate,
    endDate,
    dayparts,
    creativeId,
    targetFrequency,
  };
}

function Wizard({ draft }: { draft: CampaignDraft }) {
  const router = useRouter();
  const qc = useQueryClient();
  const form = useForm<WizardForm>({ defaultValues: { ...draft.values, targetFrequency: 4 } });
  const values = useWatch({ control: form.control }) as WizardForm;
  const [step, setStep] = useState(() => Math.min(draft.step, firstIncompleteStep(form.getValues())));
  const [terms, setTerms] = useState(false);
  const [rights, setRights] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const autosave = useAutosave(async (v: { step: number; values: WizardForm }) => {
    const { targetFrequency: _, ...rest } = v.values;
    await api.campaigns.saveDraft({ id: draft.id, step: v.step, values: rest });
  });
  const { schedule } = autosave;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else schedule({ step, values });
  }, [step, values, schedule]);

  const input = useDeferredValue(useMemo(() => (step >= 5 ? quoteInput(values) : null), [step, values]));
  const quote = useQuote(input);
  const quotePanel = (
    <QuotePanel
      quote={input ? quote.data : undefined}
      loading={quote.isFetching}
      error={quote.error ? errorMessage(quote.error) : undefined}
    />
  );

  const submit = useAction(
    async (client, total: number) => {
      await autosave.flush();
      return client.campaigns.submit({
        draftId: draft.id,
        acceptTerms: true,
        confirmCreativeRights: true,
        acknowledgedTotalCents: total,
      });
    },
    {
      toastError: false,
      success: "Submitted for review.",
      onSuccess: (c) => {
        qc.removeQueries({ queryKey: [...keys.drafts, draft.id] });
        router.push(`/campaigns/${c.id}`);
      },
    },
  );

  function go(to: number) {
    setStep(to);
    // Move focus with the content, so keyboard and screen reader users are not left behind.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    });
  }
  function next() {
    const errors = stepErrors(step, form.getValues());
    form.clearErrors();
    const entries = Object.entries(errors);
    entries.forEach(([k, message], i) =>
      form.setError(k as Path<WizardForm>, { type: "step", message }, { shouldFocus: i === 0 }),
    );
    if (entries.length) return;
    // Keep the normalized address ("example.com" becomes "https://example.com").
    if (step === 1)
      form.setValue("landingPage", WebUrl.parse(form.getValues("landingPage")), { shouldDirty: true });
    go(step + 1);
  }
  function send() {
    setAttempted(true);
    if (terms && rights && quote.data) submit.mutate(quote.data.totalCents);
  }

  const last = step === STEPS.length - 1;
  return (
    <FormProvider {...form}>
      <PageHeader
        back={
          <Link href="/campaigns" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">
            <ArrowLeft className="size-4" /> Campaigns
          </Link>
        }
        title={values.name || "New campaign"}
        actions={<SaveStatus state={autosave.state} />}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-6">
          <Stepper
            steps={[...STEPS]}
            current={step}
            reachable={Math.max(step, firstIncompleteStep(values))}
            onSelect={go}
          />
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (last) send();
            else next();
          }}
        >
          <h2 ref={heading} tabIndex={-1} className="mb-4 text-lg font-semibold outline-none">
            {STEPS[step]}
          </h2>
          {step === 0 && <GoalStep />}
          {step === 1 && <ServicesOfferStep />}
          {step === 2 && <WhereStep />}
          {step === 3 && <WhoStep />}
          {step === 4 && <CommercialStep draftId={draft.id} />}
          {step === 5 && <BudgetDatesStep quote={quotePanel} />}
          {last && (
            <ReviewStep
              quote={quotePanel}
              terms={terms}
              rights={rights}
              onTerms={setTerms}
              onRights={setRights}
              showErrors={attempted}
              onEdit={go}
            />
          )}
          {submit.error ? (
            <Notice
              tone="critical"
              role="alert"
              className="mt-6"
              action={
                errorMessage(submit.error).includes("payment method") ? (
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/billing">Open Billing</Link>
                  </Button>
                ) : undefined
              }
            >
              {errorMessage(submit.error)}
            </Notice>
          ) : null}
          <div className="mt-8 flex justify-between gap-3 border-t border-line pt-5">
            <Button variant="secondary" disabled={step === 0} onClick={() => go(step - 1)}>
              Back
            </Button>
            <Button type="submit" loading={submit.isPending} disabled={last && !quote.data}>
              {last ? "Submit for review" : "Continue"}
              {!last && <ArrowRight />}
            </Button>
          </div>
        </form>
      </div>
    </FormProvider>
  );
}

export function WizardScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const draftId = params.get("draft");
  const creativeId = params.get("creative") ?? undefined;
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (draftId || started.current) return;
    started.current = true;
    api.campaigns.createDraft({ creativeId }).then(
      (d) => router.replace(`/campaigns/new?draft=${d.id}`),
      (e: unknown) => setError(errorMessage(e)),
    );
  }, [draftId, creativeId, router]);
  // The form owns the draft once open, so a background refetch must not reset what is being typed.
  const draft = useQuery({
    queryKey: [...keys.drafts, draftId],
    queryFn: () => api.campaigns.getDraft({ id: draftId! }),
    enabled: Boolean(draftId),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (error) return <ErrorState message={error} />;
  return <Async query={draft}>{(d) => <Wizard key={d.id} draft={d} />}</Async>;
}
