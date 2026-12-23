"use client";
import { BusinessProfile, InviteInput, type BusinessProfileInput } from "@ctv/contracts";
import {
  Badge,
  Button,
  Field,
  Input,
  Notice,
  Panel,
  PanelHeader,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@ctv/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";
import type { z } from "zod";
import { Async } from "@/components/async";
import { PageHeader } from "@/components/page";
import {
  AreaFields,
  BrandFields,
  BudgetFields,
  CompanyFields,
  ServicesFields,
} from "@/features/onboarding/business-fields";
import { roleLabel } from "@/lib/labels";
import { useAction, useBusiness, useTeam } from "@/services/queries";

const sections = [
  { title: "Company", body: CompanyFields },
  { title: "Brand", body: BrandFields },
  { title: "Services", body: ServicesFields },
  { title: "Service area", body: AreaFields },
  { title: "Budget and goals", body: BudgetFields },
];

function BusinessForm({ business }: { business: BusinessProfile }) {
  const form = useForm<BusinessProfileInput, unknown, BusinessProfile>({
    resolver: zodResolver(BusinessProfile),
    defaultValues: business,
  });
  const save = useAction((api, v: BusinessProfileInput) => api.business.update(v), {
    success: "Business profile saved.",
    onSuccess: (b) => form.reset(b),
  });
  const errors = Object.keys(form.formState.errors as FieldErrors).length;
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-6">
        {sections.map(({ title, body: Body }) => (
          <Panel key={title}>
            <PanelHeader title={title} />
            <div className="border-t border-line p-5">
              <Body />
            </div>
          </Panel>
        ))}
        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-3 rounded-t-xl border border-line bg-surface px-5 py-3 shadow-raised">
          {errors > 0 && (
            <p role="alert" className="text-sm font-medium text-critical">
              Fix the highlighted fields to save.
            </p>
          )}
          <span className="mr-auto text-sm text-ink-3">
            {form.formState.isDirty ? "You have unsaved changes." : "No changes to save."}
          </span>
          <Button variant="secondary" disabled={!form.formState.isDirty} onClick={() => form.reset(business)}>
            Discard
          </Button>
          <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty}>
            Save changes
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function Team() {
  const team = useTeam();
  const form = useForm<z.infer<typeof InviteInput>>({
    resolver: zodResolver(InviteInput),
    defaultValues: { email: "", role: "manager" },
  });
  const invite = useAction((api, v: z.infer<typeof InviteInput>) => api.business.invite(v), {
    success: "Invitation created. Demonstration mode does not send email.",
    onSuccess: () => form.reset(),
  });
  const remove = useAction((api, id: string) => api.business.removeMember({ id }), {
    success: "Removed from your team.",
  });
  return (
    <Panel>
      <PanelHeader
        title="Team"
        description="Managers can run campaigns. Viewers can only look. Only the owner can change billing."
      />
      <Async query={team}>
        {(list) => (
          <ul>
            {list.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 text-sm"
              >
                <span className="mr-auto min-w-0">
                  <span className="block font-semibold">{m.fullName}</span>
                  <span className="block truncate text-ink-3">{m.email}</span>
                </span>
                {m.status === "invited" && <Badge tone="caution">Invited</Badge>}
                <Badge>{roleLabel[m.role]}</Badge>
                {m.role !== "owner" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${m.email}`}
                    onClick={() => remove.mutate(m.id)}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Async>
      <form
        noValidate
        className="flex flex-wrap items-start gap-3 border-t border-line p-5"
        onSubmit={form.handleSubmit((v) => invite.mutate(v))}
      >
        <Field label="Email" className="min-w-56 flex-1" error={form.formState.errors.email?.message}>
          <Input type="email" {...form.register("email")} />
        </Field>
        <Field label="Role" className="w-36">
          <Select {...form.register("role")}>
            <option value="manager">Manager</option>
            <option value="viewer">Viewer</option>
          </Select>
        </Field>
        <Button type="submit" className="mt-[1.625rem]" loading={invite.isPending}>
          Invite
        </Button>
      </form>
      <Notice className="m-5 mt-0" title="Managing several companies?">
        Accounts already support more than one business per user. Agency dashboards and white labeling are
        planned after launch.
      </Notice>
    </Panel>
  );
}

export function SettingsScreen() {
  const business = useBusiness();
  return (
    <>
      <PageHeader title="Settings" />
      <Tabs defaultValue="business">
        <TabsList className="mb-6">
          <TabsTrigger value="business">Business</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
        </TabsList>
        <TabsContent value="business">
          <Async query={business}>{(b) => <BusinessForm business={b} />}</Async>
        </TabsContent>
        <TabsContent value="team">
          <Team />
        </TabsContent>
      </Tabs>
    </>
  );
}
