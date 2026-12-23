"use client";
import { DemoRequestInput } from "@ctv/contracts";
import { Button, Field, Input, Notice, Select, Textarea } from "@ctv/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { industryLabel, options } from "@/lib/labels";
import { isMockMode } from "@/services";
import { errorMessage, useAction } from "@/services/queries";
import { applyFieldErrors } from "./auth-forms";

export function BookDemoForm() {
  const form = useForm<z.input<typeof DemoRequestInput>, unknown, z.output<typeof DemoRequestInput>>({
    resolver: zodResolver(DemoRequestInput),
    defaultValues: {
      fullName: "",
      businessName: "",
      email: "",
      phone: "",
      industry: "roofing",
      monthlyBudget: "1500_5000",
      preferredTime: "morning",
      notes: "",
    },
  });
  const { errors } = form.formState;
  const send = useAction((api, v: z.output<typeof DemoRequestInput>) => api.marketing.requestDemo(v), {
    toastError: false,
  });
  if (send.isSuccess)
    return (
      <div role="status" className="rounded-xl border border-line bg-surface p-8 text-center shadow-panel">
        <CalendarCheck className="mx-auto size-10 text-positive" aria-hidden="true" />
        <h2 className="mt-3 text-xl font-semibold">
          {isMockMode ? "This is where your request would go in" : "We have your request"}
        </h2>
        <p className="mt-1 text-ink-2">
          {isMockMode
            ? "This is a demonstration, so nothing was sent."
            : "We will reply by email to set a time."}
        </p>
        <Button asChild className="mt-5" variant="secondary">
          <Link href="/login">Explore the demo account</Link>
        </Button>
      </div>
    );
  return (
    <form
      noValidate
      className="grid gap-5 rounded-xl border border-line bg-surface p-6 shadow-panel sm:grid-cols-2"
      onSubmit={form.handleSubmit((v) =>
        send.mutate(v, { onError: (e) => applyFieldErrors(e, form.setError) }),
      )}
    >
      {send.error ? (
        <Notice tone="critical" role="alert" className="sm:col-span-2">
          {errorMessage(send.error)}
        </Notice>
      ) : null}
      <Field label="Your name" error={errors.fullName?.message} required>
        <Input autoComplete="name" {...form.register("fullName")} />
      </Field>
      <Field label="Business name" error={errors.businessName?.message} required>
        <Input autoComplete="organization" {...form.register("businessName")} />
      </Field>
      <Field label="Email" error={errors.email?.message} required>
        <Input type="email" autoComplete="email" {...form.register("email")} />
      </Field>
      <Field label="Phone" error={errors.phone?.message} required>
        <Input inputMode="tel" autoComplete="tel" {...form.register("phone")} />
      </Field>
      <Field label="Trade">
        <Select {...form.register("industry")}>
          {options(industryLabel).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Monthly advertising budget">
        <Select {...form.register("monthlyBudget")}>
          <option value="under_1500">Under $1,500</option>
          <option value="1500_5000">$1,500 to $5,000</option>
          <option value="5000_15000">$5,000 to $15,000</option>
          <option value="over_15000">Over $15,000</option>
        </Select>
      </Field>
      <Field label="Best time to talk" className="sm:col-span-2">
        <Select {...form.register("preferredTime")}>
          <option value="morning">Before the crews head out</option>
          <option value="midday">Midday</option>
          <option value="afternoon">Late afternoon</option>
        </Select>
      </Field>
      <Field
        label="Anything we should know?"
        optional
        className="sm:col-span-2"
        error={errors.notes?.message}
      >
        <Textarea rows={3} {...form.register("notes")} />
      </Field>
      <Button type="submit" className="sm:col-span-2" loading={send.isPending}>
        Request a demo
      </Button>
    </form>
  );
}
