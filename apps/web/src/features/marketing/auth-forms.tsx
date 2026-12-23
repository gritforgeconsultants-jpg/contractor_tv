"use client";
import { ApiError, LoginInput, SignupInput, type ApiClient } from "@ctv/contracts";
import { Button, CheckField, Field, Input, Notice } from "@ctv/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { HardHat, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { type z } from "zod";
import { api, isMockMode } from "@/services";
import { errorMessage, keys } from "@/services/queries";
import { useQueryClient } from "@tanstack/react-query";

/** Only same-site paths. Prevents /login?next=https://evil.example from redirecting off site. */
export function safeNext(next: string | null, fallback: string): string {
  return next && /^\/(?![/\\])/.test(next) ? next : fallback;
}

export function applyFieldErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>) {
  if (e instanceof ApiError && e.fieldErrors)
    for (const [k, message] of Object.entries(e.fieldErrors)) if (k) setError(k as Path<T>, { message });
}

function useEnter() {
  const qc = useQueryClient();
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function enter(key: string, call: (client: ApiClient) => ReturnType<ApiClient["auth"]["login"]>) {
    setBusy(key);
    setError(null);
    try {
      const session = await call(api);
      qc.setQueryData(keys.session, session);
      const isAdmin = session.memberships.some((m) => m.role === "platform_admin");
      router.replace(
        !session.onboardingComplete
          ? "/onboarding"
          : safeNext(params.get("next"), isAdmin ? "/admin" : "/dashboard"),
      );
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
      throw e;
    }
  }
  return { enter, error, busy };
}

function DemoEntrance({ busy, enter }: Pick<ReturnType<typeof useEnter>, "busy" | "enter">) {
  if (!isMockMode) return null;
  return (
    <section aria-label="Explore the demo" className="mt-8 border-t border-line pt-6">
      <h2 className="font-sans text-sm font-semibold">Explore the demo</h2>
      <p className="mt-1 text-[0.8125rem] text-ink-3">
        No account needed. Everything inside is invented and stays in this browser.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Button
          variant="secondary"
          loading={busy === "contractor"}
          onClick={() =>
            void enter("contractor", (c) => c.auth.demoLogin({ as: "contractor" })).catch(() => {})
          }
        >
          <HardHat /> Contractor
        </Button>
        <Button
          variant="secondary"
          loading={busy === "admin"}
          onClick={() => void enter("admin", (c) => c.auth.demoLogin({ as: "admin" })).catch(() => {})}
        >
          <ShieldCheck /> Administrator
        </Button>
      </div>
    </section>
  );
}

export function LoginForm() {
  const { enter, error, busy } = useEnter();
  const form = useForm({ resolver: zodResolver(LoginInput), defaultValues: { email: "", password: "" } });
  const { errors } = form.formState;
  return (
    <>
      <h1 className="text-2xl font-semibold">Log in</h1>
      <p className="mt-1 text-sm text-ink-2">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>
      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={form.handleSubmit((v) => enter("form", (c) => c.auth.login(v)).catch(() => {}))}
      >
        {error && (
          <Notice tone="critical" role="alert">
            {error}
          </Notice>
        )}
        <Field label="Email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" {...form.register("email")} />
        </Field>
        <Field
          label="Password"
          error={errors.password?.message}
          required
          hint={isMockMode ? "Demonstration mode accepts any password." : undefined}
        >
          <Input type="password" autoComplete="current-password" {...form.register("password")} />
        </Field>
        <Button type="submit" className="w-full" loading={busy === "form"}>
          Log in
        </Button>
        <Link
          href="/reset-password"
          className="block text-center text-sm font-semibold text-brand hover:underline"
        >
          Forgot your password?
        </Link>
      </form>
      <DemoEntrance busy={busy} enter={enter} />
    </>
  );
}

export function SignupForm() {
  const { enter, error, busy } = useEnter();
  const form = useForm<z.input<typeof SignupInput>, unknown, z.output<typeof SignupInput>>({
    resolver: zodResolver(SignupInput),
    defaultValues: {
      fullName: "",
      businessName: "",
      email: "",
      password: "",
      acceptTerms: false as unknown as true,
    },
  });
  const { errors } = form.formState;
  return (
    <>
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-ink-2">
        Already have one?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Log in
        </Link>
      </p>
      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={form.handleSubmit((v) =>
          enter("form", (c) => c.auth.signup(v)).catch((e: unknown) => applyFieldErrors(e, form.setError)),
        )}
      >
        {error && (
          <Notice tone="critical" role="alert">
            {error}
          </Notice>
        )}
        <Field label="Your name" error={errors.fullName?.message} required>
          <Input autoComplete="name" {...form.register("fullName")} />
        </Field>
        <Field label="Business name" error={errors.businessName?.message} required>
          <Input autoComplete="organization" {...form.register("businessName")} />
        </Field>
        <Field label="Email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" {...form.register("email")} />
        </Field>
        <Field
          label="Password"
          hint="At least 12 characters. A short sentence works well."
          error={errors.password?.message}
          required
        >
          <Input type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Controller
          control={form.control}
          name="acceptTerms"
          render={({ field }) => (
            <CheckField
              checked={field.value}
              onCheckedChange={field.onChange}
              error={errors.acceptTerms?.message}
              label={
                <>
                  I accept the{" "}
                  <Link href="/terms" className="text-brand underline">
                    terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" className="text-brand underline">
                    privacy policy
                  </Link>
                </>
              }
            />
          )}
        />
        <Button type="submit" className="w-full" loading={busy === "form"}>
          Create account
        </Button>
        {isMockMode && (
          <p className="text-[0.8125rem] text-ink-3">
            Demonstration mode: your details stay in this browser. No email is sent.
          </p>
        )}
      </form>
    </>
  );
}

const ResetInput = LoginInput.pick({ email: true });
export function ResetForm() {
  const form = useForm({ resolver: zodResolver(ResetInput), defaultValues: { email: "" } });
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      {form.formState.isSubmitSuccessful && !error ? (
        <Notice tone="success" role="status" className="mt-6" title="Check your email">
          If that address has an account, a reset link is on its way.
          {isMockMode && " Demonstration mode does not send email."}
        </Notice>
      ) : (
        <form
          noValidate
          className="mt-6 space-y-4"
          onSubmit={form.handleSubmit(async (v) => {
            setError(null);
            await api.auth.requestPasswordReset(v).catch((e: unknown) => setError(errorMessage(e)));
          })}
        >
          {error && (
            <Notice tone="critical" role="alert">
              {error}
            </Notice>
          )}
          <Field label="Email" error={form.formState.errors.email?.message} required>
            <Input type="email" autoComplete="email" {...form.register("email")} />
          </Field>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
      <Link href="/login" className="mt-6 block text-center text-sm font-semibold text-brand hover:underline">
        Back to log in
      </Link>
    </>
  );
}
