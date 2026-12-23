"use client";
import type { Lead, LeadStatus } from "@ctv/contracts";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  MoneyInput,
  Panel,
  Segmented,
  Select,
  Sheet,
  Table,
  Textarea,
  cn,
} from "@ctv/ui";
import {
  CalendarCheck,
  Download,
  FileText,
  Inbox,
  Mail,
  NotebookPen,
  Phone,
  PhoneMissed,
  RefreshCw,
  Search,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { Async } from "@/components/async";
import { Facts, PageHeader } from "@/components/page";
import { saveBlob } from "@/features/studio/export-draft";
import { leadsToCsv } from "@/lib/csv";
import { today } from "@/lib/dates";
import { formatDateTime, formatMoney, formatMoneyRounded, formatPhone, formatRelative } from "@/lib/format";
import { confidenceLabel, leadStatus, options } from "@/lib/labels";
import { useAction, useLeads } from "@/services/queries";

type View = "all" | "calls" | "forms" | "followup";
type Update = Omit<Parameters<import("@ctv/contracts").ApiClient["leads"]["update"]>[0], "id">;

export function filterLeads(
  leads: Lead[],
  f: { view: View; status: LeadStatus | ""; query: string },
  now = Date.now(),
): Lead[] {
  const q = f.query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return leads.filter(
    (l) =>
      (f.view === "all" ||
        (f.view === "calls" && l.channel === "call") ||
        (f.view === "forms" && l.channel === "form") ||
        (f.view === "followup" &&
          l.followUpAt !== null &&
          new Date(l.followUpAt).getTime() <= now + 86_400_000 &&
          !["won", "lost"].includes(l.status))) &&
      (!f.status || l.status === f.status) &&
      (!q ||
        [l.name, l.city, l.zip, l.service, l.campaignName ?? "", l.email ?? ""].some((v) =>
          v.toLowerCase().includes(q),
        ) ||
        (digits.length > 2 && l.phone.replace(/\D/g, "").includes(digits))),
  );
}

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

const activityIcon = {
  call: Phone,
  form: FileText,
  note: NotebookPen,
  status: RefreshCw,
  appointment: CalendarCheck,
};
const channelLabel = (l: Lead) =>
  l.channel === "call"
    ? l.activity.some((a) => a.callOutcome === "missed")
      ? "Missed call"
      : "Call"
    : "Web form";

function LeadPanel({ lead }: { lead: Lead }) {
  const [note, setNote] = useState("");
  // Edits commit when the field loses focus, so typing 14500 is one save and one history entry, not five.
  const [money, setMoney] = useState<{ estimatedValueCents?: number | null; revenueCents?: number | null }>(
    {},
  );
  const [lost, setLost] = useState(lead.lostReason ?? "");
  const update = useAction((api, patch: Update) => api.leads.update({ id: lead.id, ...patch }), {
    success: "Lead updated.",
  });
  const addNote = useAction((api, body: string) => api.leads.addNote({ id: lead.id, body }), {
    success: "Note added.",
    onSuccess: () => setNote(""),
  });
  const commit = (k: "estimatedValueCents" | "revenueCents") => {
    const v = money[k];
    if (v !== undefined && v !== lead[k]) update.mutate({ [k]: v });
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href={`tel:${lead.phone.replace(/\D/g, "")}`}>
            <Phone /> {formatPhone(lead.phone)}
          </a>
        </Button>
        {lead.email && (
          <Button asChild variant="secondary">
            <a href={`mailto:${lead.email}`}>
              <Mail /> Email
            </a>
          </Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status">
          <Select
            value={lead.status}
            disabled={update.isPending}
            onChange={(e) => update.mutate({ status: e.target.value as LeadStatus })}
          >
            {options(
              Object.fromEntries(Object.entries(leadStatus).map(([k, v]) => [k, v.label])) as Record<
                LeadStatus,
                string
              >,
            ).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Estimated job value">
          <MoneyInput
            value={
              money.estimatedValueCents !== undefined ? money.estimatedValueCents : lead.estimatedValueCents
            }
            onChange={(estimatedValueCents) => setMoney({ ...money, estimatedValueCents })}
            onBlur={() => commit("estimatedValueCents")}
          />
        </Field>
        {lead.status === "won" && (
          <Field label="Final revenue" hint="Counts toward your return on ad spend.">
            <MoneyInput
              value={money.revenueCents !== undefined ? money.revenueCents : lead.revenueCents}
              onChange={(revenueCents) => setMoney({ ...money, revenueCents })}
              onBlur={() => commit("revenueCents")}
            />
          </Field>
        )}
        {lead.status === "lost" && (
          <Field label="Why was it lost?" optional>
            <Input
              value={lost}
              maxLength={200}
              onChange={(e) => setLost(e.target.value)}
              onBlur={() => lost !== (lead.lostReason ?? "") && update.mutate({ lostReason: lost || null })}
            />
          </Field>
        )}
        <Field label="Appointment">
          <Input
            key={`a${lead.appointmentAt}`}
            type="datetime-local"
            defaultValue={toLocalInput(lead.appointmentAt)}
            onBlur={(e) =>
              e.target.value !== toLocalInput(lead.appointmentAt) &&
              update.mutate({ appointmentAt: fromLocalInput(e.target.value) })
            }
          />
        </Field>
        <Field
          label="Follow-up reminder"
          hint={lead.followUpAt ? formatRelative(lead.followUpAt) : undefined}
        >
          <Input
            key={`f${lead.followUpAt}`}
            type="datetime-local"
            defaultValue={toLocalInput(lead.followUpAt)}
            onBlur={(e) =>
              e.target.value !== toLocalInput(lead.followUpAt) &&
              update.mutate({ followUpAt: fromLocalInput(e.target.value) })
            }
          />
        </Field>
      </div>
      <section>
        <h3 className="text-sm font-semibold">Where this lead came from</h3>
        <Facts
          items={[
            ["Campaign", lead.campaignName ?? "Not matched"],
            ["Match", confidenceLabel[lead.attribution.confidence]],
            ["Why", lead.attribution.reason],
            ["Service", lead.service],
            ["Location", `${lead.city} ${lead.zip}`],
          ]}
        />
      </section>
      <section>
        <h3 className="mb-2 text-sm font-semibold">Notes and history</h3>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            addNote.mutate(note);
          }}
        >
          <Field label={<span className="sr-only">New note</span>}>
            <Textarea
              rows={2}
              placeholder="Add a note"
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            loading={addNote.isPending}
            disabled={!note.trim()}
          >
            Add note
          </Button>
        </form>
        <ol className="mt-4 space-y-4">
          {lead.activity.map((a) => {
            const Icon = a.callOutcome === "missed" ? PhoneMissed : activityIcon[a.kind];
            return (
              <li key={a.id} className="flex gap-3 text-sm">
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    a.callOutcome === "missed" ? "text-critical" : "text-ink-3",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="break-words whitespace-pre-wrap">{a.body}</p>
                  <p className="text-[0.8125rem] text-ink-3">
                    {formatDateTime(a.at)}
                    {a.callDurationSec
                      ? ` · ${Math.floor(a.callDurationSec / 60)}m ${a.callDurationSec % 60}s`
                      : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export function LeadsScreen() {
  const query = useLeads();
  const router = useRouter();
  const params = useSearchParams();
  const selected = query.data?.find((l) => l.id === params.get("lead"));
  const [view, setView] = useState<View>("all");
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [text, setText] = useState("");
  const search = useDeferredValue(text);
  const leads = useMemo(
    () => filterLeads(query.data ?? [], { view, status, query: search }),
    [query.data, view, status, search],
  );
  const [limit, setLimit] = useState(25);
  const open = (id: string | null) => router.replace(id ? `/leads?lead=${id}` : "/leads", { scroll: false });
  const won = leads.filter((l) => l.status === "won");
  return (
    <>
      <PageHeader
        title="Leads"
        description="Calls and form requests from your tracking numbers, QR codes and website."
        actions={
          <Button
            variant="secondary"
            disabled={!leads.length}
            onClick={() =>
              saveBlob(
                new Blob(["\ufeff", leadsToCsv(leads)], { type: "text/csv;charset=utf-8" }),
                `leads-${today()}.csv`,
              )
            }
          >
            <Download /> Export {leads.length} as CSV
          </Button>
        }
      />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Segmented
            label="Lead type"
            value={view}
            onChange={setView}
            className="max-w-full overflow-x-auto"
            options={[
              { value: "all", label: "All" },
              { value: "calls", label: "Calls" },
              { value: "forms", label: "Forms" },
              { value: "followup", label: "Follow up now" },
            ]}
          />
          <Select
            aria-label="Status"
            className="w-40"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus | "")}
          >
            <option value="">Any status</option>
            {Object.entries(leadStatus).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <div className="relative min-w-48 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search leads"
              placeholder="Name, phone, city or service"
              className="pl-9"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        </div>
        <Async query={query}>
          {(all) =>
            !all.length ? (
              <EmptyState icon={<Inbox />} title="Your lead inbox is empty">
                When someone calls a tracking number or fills out your form, they show up here.
              </EmptyState>
            ) : !leads.length ? (
              <EmptyState
                icon={<Search />}
                title="No leads match"
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setView("all");
                      setStatus("");
                      setText("");
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <>
                <p className="border-t border-line px-5 py-2.5 text-[0.8125rem] text-ink-2" role="status">
                  {leads.length} leads · {won.length} won ·{" "}
                  {formatMoneyRounded(won.reduce((s, l) => s + (l.revenueCents ?? 0), 0))} revenue
                </p>
                <Table caption="Leads" className="min-w-[56rem]">
                  <thead>
                    <tr>
                      <th scope="col">Customer</th>
                      <th scope="col">Status</th>
                      <th scope="col">Service</th>
                      <th scope="col">Campaign</th>
                      <th scope="col">Match</th>
                      <th scope="col">Received</th>
                      <th scope="col" className="text-right">
                        Value
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.slice(0, limit).map((l) => (
                      <tr key={l.id} className="hover:bg-canvas/60">
                        <td>
                          <button
                            type="button"
                            className="min-h-6 text-left font-semibold hover:underline"
                            onClick={() => open(l.id)}
                          >
                            {l.name}
                          </button>
                          <span className="block text-[0.8125rem] text-ink-3">{formatPhone(l.phone)}</span>
                        </td>
                        <td>
                          <Badge tone={leadStatus[l.status].tone}>{leadStatus[l.status].label}</Badge>
                        </td>
                        <td>
                          {l.service}
                          <span className="block text-[0.8125rem] text-ink-3">{channelLabel(l)}</span>
                        </td>
                        <td>{l.campaignName ?? <span className="text-ink-3">Not matched</span>}</td>
                        <td>{confidenceLabel[l.attribution.confidence]}</td>
                        <td className="whitespace-nowrap">{formatRelative(l.createdAt)}</td>
                        <td className="text-right tabular-nums">
                          {l.revenueCents !== null ? (
                            <span className="font-semibold">{formatMoney(l.revenueCents)}</span>
                          ) : l.estimatedValueCents !== null ? (
                            <span className="text-ink-2">
                              Est. {formatMoneyRounded(l.estimatedValueCents)}
                            </span>
                          ) : (
                            <span className="text-ink-3">Not set</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                {leads.length > limit && (
                  <div className="border-t border-line p-3 text-center">
                    <Button variant="ghost" onClick={() => setLimit(limit + 25)}>
                      Show 25 more
                    </Button>
                  </div>
                )}
              </>
            )
          }
        </Async>
      </Panel>
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(o) => !o && open(null)}
        title={selected?.name}
        description={selected && `${channelLabel(selected)}, ${formatDateTime(selected.createdAt)}`}
      >
        {selected && <LeadPanel key={selected.id} lead={selected} />}
      </Sheet>
    </>
  );
}
