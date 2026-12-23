"use client";
import { ApiError, BusinessProfile, type BusinessProfileInput, type OnboardingDraft } from "@ctv/contracts";
import { Button, Logo, Meter, Notice, Stepper } from "@ctv/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch, type Path } from "react-hook-form";
import { Async } from "@/components/async";
import { SaveStatus } from "@/components/save-status";
import { DemoBanner } from "@/components/shell";
import { useAutosave } from "@/lib/use-autosave";
import { api, isMockMode } from "@/services";
import { errorMessage, useAction } from "@/services/queries";
import {
  AreaFields,
  BrandFields,
  BudgetFields,
  CompanyFields,
  ServicesFields,
  emptyBusiness,
} from "./business-fields";

const steps: {
  title: string;
  intro: string;
  fields: (keyof BusinessProfileInput)[];
  body: () => React.ReactNode;
}[] = [
  {
    title: "Your business",
    intro: "We use this in your commercials and on invoices.",
    fields: [
      "businessName",
      "industry",
      "website",
      "phone",
      "address",
      "contactName",
      "contactEmail",
      "licenseNumber",
    ],
    body: CompanyFields,
  },
  {
    title: "Your brand",
    intro: "Your logo and colors carry through every commercial.",
    fields: ["brandColors", "logoAssetId"],
    body: BrandFields,
  },
  {
    title: "Your services",
    intro: "Choose everything you might want to advertise.",
    fields: ["services"],
    body: ServicesFields,
  },
  {
    title: "Your service area",
    intro: "Where do you want jobs? You can narrow this for each campaign.",
    fields: ["serviceAreas"],
    body: AreaFields,
  },
  {
    title: "Budget and goals",
    intro: "Nothing is charged now. This sets your starting point.",
    fields: ["averageJobValueCents", "monthlyBudgetCents", "objectives"],
    body: BudgetFields,
  },
];

/** Contract issues that belong to one step, as [path, message]. */
export function onboardingErrors(step: number, values: BusinessProfileInput): [string, string][] {
  const result = BusinessProfile.safeParse(values);
  if (result.success) return [];
  const mine = steps[step]!.fields as string[];
  const seen = new Set<string>();
  return result.error.issues.flatMap((i): [string, string][] => {
    const path = i.path.join(".");
    if (!mine.includes(String(i.path[0])) || seen.has(path)) return [];
    seen.add(path);
    return [[path, i.message]];
  });
}

function Form({ draft }: { draft: OnboardingDraft }) {
  const router = useRouter();
  const qc = useQueryClient();
  const saved = draft.values as Partial<BusinessProfileInput>;
  const form = useForm<BusinessProfileInput>({
    defaultValues: { ...emptyBusiness, ...saved, address: { ...emptyBusiness.address, ...saved.address } },
  });
  const values = useWatch({ control: form.control }) as BusinessProfileInput;
  const [step, setStep] = useState(Math.min(draft.step, steps.length - 1));
  const [furthest, setFurthest] = useState(step);
  const heading = useRef<HTMLHeadingElement>(null);
  const autosave = useAutosave((v: { step: number; values: BusinessProfileInput }) =>
    api.onboarding.save({ step: v.step, values: { ...v.values } }),
  );
  const { schedule } = autosave;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else schedule({ step, values });
  }, [step, values, schedule]);

  const finish = useAction(
    async (client, v: BusinessProfileInput) => {
      await autosave.flush();
      return client.onboarding.complete(v);
    },
    {
      toastError: false,
      onSuccess: () => {
        void qc.invalidateQueries();
        router.replace("/dashboard");
      },
    },
  );
  const logout = useAction((client) => client.auth.logout(), { onSuccess: () => router.replace("/login") });

  function show(errors: [string, string][]) {
    form.clearErrors();
    errors.forEach(([path, message], i) =>
      form.setError(path as Path<BusinessProfileInput>, { type: "step", message }, { shouldFocus: i === 0 }),
    );
    return errors.length > 0;
  }
  function go(to: number) {
    setStep(to);
    setFurthest((f) => Math.max(f, to));
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    });
  }
  function next() {
    const v = form.getValues();
    if (show(onboardingErrors(step, v))) return;
    if (step < steps.length - 1) return go(step + 1);
    const incomplete = steps.findIndex((_, i) => onboardingErrors(i, v).length > 0);
    if (incomplete >= 0) {
      go(incomplete);
      show(onboardingErrors(incomplete, v));
      return;
    }
    finish.mutate(v);
  }
  const current = steps[step]!;
  const Body = current.body;
  return (
    <FormProvider {...form}>
      {isMockMode && <DemoBanner />}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <SaveStatus state={autosave.state} />
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void autosave
                  .flush()
                  .catch(() => {})
                  .then(() => logout.mutate(undefined))
              }
            >
              <LogOut /> Save and exit
            </Button>
          </div>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)]"
      >
        <div>
          <Stepper steps={steps.map((s) => s.title)} current={step} reachable={furthest} onSelect={go} />
          <div className="mt-5 hidden px-2.5 lg:block">
            <Meter value={step} max={steps.length} label="Setup progress" />
            <p className="mt-2 text-[0.8125rem] text-ink-3">
              {step} of {steps.length} complete. Leave any time and pick up here.
            </p>
          </div>
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">
            {current.title}
          </h1>
          <p className="mt-1 mb-6 text-ink-2">{current.intro}</p>
          <Body />
          {finish.error ? (
            <Notice tone="critical" role="alert" className="mt-6">
              {errorMessage(finish.error)}
              {finish.error instanceof ApiError && finish.error.fieldErrors && (
                <span className="block">{Object.values(finish.error.fieldErrors).join(" ")}</span>
              )}
            </Notice>
          ) : null}
          <div className="mt-8 flex justify-between border-t border-line pt-5">
            <Button variant="secondary" disabled={step === 0} onClick={() => go(step - 1)}>
              Back
            </Button>
            <Button type="submit" loading={finish.isPending}>
              {step === steps.length - 1 ? "Finish setup" : "Continue"}{" "}
              {step < steps.length - 1 && <ArrowRight />}
            </Button>
          </div>
        </form>
      </main>
    </FormProvider>
  );
}

export function OnboardingScreen() {
  const draft = useQuery({
    queryKey: ["onboarding"],
    queryFn: () => api.onboarding.get(),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  return <Async query={draft}>{(d) => <Form draft={d} />}</Async>;
}
