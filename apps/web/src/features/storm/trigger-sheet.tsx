"use client";
import {
  SaveTriggerInput,
  type StormTrigger,
  type WeatherEvidence,
  type WeatherHazard,
} from "@ctv/contracts";
import {
  Button,
  CheckField,
  Chips,
  ChoiceCards,
  Field,
  Input,
  MoneyInput,
  Notice,
  Select,
  Sheet,
} from "@ctv/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { AreaPicker } from "@/components/area-picker";
import { evidenceLabel, hazardLabel, options } from "@/lib/labels";
import { useAction, useCreatives } from "@/services/queries";

type FormIn = z.input<typeof SaveTriggerInput>;
type FormOut = z.output<typeof SaveTriggerInput>;
const blank: FormIn = {
  name: "",
  enabled: true,
  hazards: [],
  minimumEvidence: "observed_report",
  areas: [],
  creativeId: "",
  dailyBudgetCents: 20_000,
  eventBudgetCapCents: 100_000,
  monthlyBudgetCapCents: 200_000,
  durationDays: 5,
  activation: "manual",
  consentToAutomatic: false,
};

export function TriggerSheet({ trigger, onClose }: { trigger: StormTrigger | null; onClose: () => void }) {
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(SaveTriggerInput),
    defaultValues: trigger ? { ...trigger, consentToAutomatic: trigger.activation === "automatic" } : blank,
  });
  const { register, control, formState } = form;
  const e = formState.errors;
  const activation = useWatch({ control, name: "activation" });
  const creatives = useCreatives().data?.filter(
    (c) => c.status === "approved" && c.platformReview === "approved",
  );
  const save = useAction((api, v: FormOut) => api.storm.saveTrigger(v), {
    success: "Trigger saved.",
    onSuccess: onClose,
  });
  const money = (
    name: "dailyBudgetCents" | "eventBudgetCapCents" | "monthlyBudgetCapCents",
    label: string,
    hint?: string,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field label={label} hint={hint} error={fieldState.error?.message} required>
          <MoneyInput value={field.value || null} onChange={(v) => field.onChange(v ?? 0)} />
        </Field>
      )}
    />
  );
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={trigger ? "Edit trigger" : "New weather trigger"}
      className="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="trigger-form" loading={save.isPending}>
            Save trigger
          </Button>
        </>
      }
    >
      <form
        id="trigger-form"
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
      >
        <Field label="Trigger name" error={e.name?.message} required>
          <Input {...register("name")} placeholder="Hail in Collin County" />
        </Field>
        <Controller
          control={control}
          name="hazards"
          render={({ field }) => (
            <Field group label="What weather should we watch for?" error={e.hazards?.message}>
              <Chips<WeatherHazard>
                options={options(hazardLabel)}
                value={field.value}
                onChange={field.onChange}
              />
            </Field>
          )}
        />
        <Field
          label="How certain should it be?"
          hint="Stronger evidence means fewer false starts. No level below “Confirmed damage” means homes were damaged."
          required
        >
          <Select {...register("minimumEvidence")}>
            {(Object.keys(evidenceLabel) as WeatherEvidence[]).map((k) => (
              <option key={k} value={k}>
                {evidenceLabel[k].label}: {evidenceLabel[k].meaning.toLowerCase()}
              </option>
            ))}
          </Select>
        </Field>
        <Controller
          control={control}
          name="areas"
          render={({ field }) => (
            <div>
              <p className="mb-1.5 text-sm font-semibold">Where should it watch?</p>
              <AreaPicker
                include={field.value}
                exclude={[]}
                allowExclusions={false}
                error={e.areas?.message}
                onChange={(a) => field.onChange(a.include)}
              />
            </div>
          )}
        />
        {creatives?.length === 0 ? (
          <Notice tone="caution" title="You need an approved commercial">
            Both you and our team must approve it before a trigger can use it.{" "}
            <Link href="/studio" className="font-semibold text-brand underline">
              Open the studio
            </Link>
          </Notice>
        ) : (
          <Field
            label="Approved commercial"
            hint="Offer an inspection or help. Do not claim that homes are damaged."
            error={e.creativeId?.message}
            required
          >
            <Select {...register("creativeId")}>
              <option value="">Choose a commercial</option>
              {creatives?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.durationSec} seconds)
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          {money("dailyBudgetCents", "Budget per day")}
          <Field label="Days to run" error={e.durationDays?.message} required>
            <Input type="number" min={1} max={30} {...register("durationDays", { valueAsNumber: true })} />
          </Field>
          {money("eventBudgetCapCents", "Most to spend per event")}
          {money("monthlyBudgetCapCents", "Most to spend per month", "Across every event for this trigger.")}
        </div>
        <Controller
          control={control}
          name="activation"
          render={({ field }) => (
            <Field group label="When a match is found">
              <ChoiceCards
                label="Activation"
                value={field.value ?? "manual"}
                onChange={field.onChange}
                options={[
                  {
                    value: "manual",
                    title: "Ask me first",
                    description: "Nothing is spent until you approve. Recommended.",
                  },
                  {
                    value: "automatic",
                    title: "Run automatically",
                    description: "Starts within your caps without asking.",
                  },
                ]}
              />
            </Field>
          )}
        />
        {activation === "automatic" && (
          <Controller
            control={control}
            name="consentToAutomatic"
            render={({ field }) => (
              <CheckField
                className="rounded-lg border border-caution-mark/50 bg-caution-soft p-4"
                checked={Boolean(field.value)}
                onCheckedChange={field.onChange}
                error={e.consentToAutomatic?.message}
                label="StormWatch may spend up to my caps without asking first"
                hint="We record when you agreed. You can turn this off or pause everything at any time."
              />
            )}
          />
        )}
        <Controller
          control={control}
          name="enabled"
          render={({ field }) => (
            <CheckField
              label="Start watching when I save"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </form>
    </Sheet>
  );
}
