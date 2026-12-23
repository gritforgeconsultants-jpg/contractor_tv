"use client";
import type { Asset, CreateCreativeInput, CreativeTemplate } from "@ctv/contracts";
import { Button, ChoiceCards, Field, Input, Notice, Panel, Segmented, Select, cn } from "@ctv/ui";
import { ArrowLeft, FileVideo, LayoutTemplate, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { z } from "zod";
import { Async } from "@/components/async";
import { PageHeader } from "@/components/page";
import { UploadButton } from "@/components/upload-button";
import { industryLabel, objectiveLabel, options } from "@/lib/labels";
import { useAction, useBusiness, useTemplates } from "@/services/queries";
import { CommercialFrame, UploadedVideo } from "./player";

type Input_ = z.input<typeof CreateCreativeInput>;
type Origin = Input_["origin"];

function TemplatePicker({
  templates,
  value,
  onChange,
  durationSec,
}: {
  templates: CreativeTemplate[];
  value: string;
  onChange: (id: string) => void;
  durationSec: 15 | 30;
}) {
  const business = useBusiness().data;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {templates.map((t) => {
        const on = t.id === value;
        return (
          <li key={t.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onChange(t.id)}
              className={cn(
                "block w-full rounded-xl border border-line bg-surface p-3 text-left shadow-panel hover:border-line-strong",
                on && "border-brand ring-1 ring-brand",
              )}
            >
              <CommercialFrame
                creative={{
                  scenes: durationSec === 15 ? t.scenes.s15 : t.scenes.s30,
                  brandColors: business?.brandColors ?? { primary: "#12355B", secondary: "#F2A541" },
                  businessName: business?.businessName ?? "Your business",
                  phone: "",
                  qrUrl: "",
                  logoAssetId: null,
                }}
              />
              <span className="mt-3 block text-xs font-semibold text-ink-3">{industryLabel[t.industry]}</span>
              <span className="block text-sm font-semibold">{t.name}</span>
              <span className="mt-0.5 block text-[0.8125rem] text-ink-2">{t.description}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CreateScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get("from");
  const campaign = params.get("campaign");
  const [origin, setOrigin] = useState<Origin>(from === "template" || from === "upload" ? from : "ai");
  const [name, setName] = useState("");
  const [durationSec, setDuration] = useState<15 | 30>(30);
  const [objective, setObjective] = useState<Input_["objective"]>("lead_generation");
  const [offer, setOffer] = useState("");
  const [templateId, setTemplate] = useState<string | null>(null);
  const [video, setVideo] = useState<Asset | null>(null);
  const [missing, setMissing] = useState<Record<string, string>>({});
  const business = useBusiness();
  const templates = useTemplates();
  const chosenTemplate =
    templateId ??
    templates.data?.find((t) => t.industry === business.data?.industry)?.id ??
    templates.data?.[0]?.id ??
    "";

  const create = useAction((api, input: Input_) => api.creatives.create(input), {
    onSuccess: (c) => router.push(`/studio/${c.id}${campaign ? `?campaign=${campaign}` : ""}`),
  });
  function submit() {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = "Name this commercial";
    if (origin === "upload" && !video) errors.video = "Upload a video first";
    setMissing(errors);
    if (!Object.keys(errors).length)
      create.mutate({
        name,
        origin,
        durationSec,
        objective,
        offer,
        templateId: origin === "template" ? chosenTemplate : undefined,
        videoAssetId: video?.id,
      });
  }
  return (
    <>
      <PageHeader
        back={
          <Link href="/studio" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">
            <ArrowLeft className="size-4" /> Commercials
          </Link>
        }
        title="New commercial"
      />
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <ChoiceCards<Origin>
          label="How to start"
          className="lg:grid-cols-3"
          value={origin}
          onChange={setOrigin}
          options={[
            {
              value: "ai",
              title: "Create with AI",
              description: "We draft a script and scenes for your trade. You edit everything.",
              icon: <Sparkles />,
            },
            {
              value: "template",
              title: "Start from a template",
              description: "Pick a finished story and make it yours.",
              icon: <LayoutTemplate />,
            },
            {
              value: "upload",
              title: "Upload a commercial",
              description: "Already have a finished 15 or 30 second video?",
              icon: <FileVideo />,
            },
          ]}
        />
        <Panel className="grid gap-5 p-5 md:grid-cols-2">
          <Field label="Name" hint="Only your team sees this." error={missing.name} required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Spring roof inspections"
            />
          </Field>
          <Field label="Goal">
            <Select value={objective} onChange={(e) => setObjective(e.target.value as Input_["objective"])}>
              {options(objectiveLabel).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Offer" optional hint="Shown on the last scene.">
            <Input
              value={offer}
              maxLength={90}
              onChange={(e) => setOffer(e.target.value)}
              placeholder="Free roof inspection"
            />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Length</p>
            <Segmented
              label="Length"
              value={String(durationSec) as "15" | "30"}
              onChange={(v) => setDuration(v === "15" ? 15 : 30)}
              options={[
                { value: "15", label: "15 seconds" },
                { value: "30", label: "30 seconds" },
              ]}
            />
          </div>
        </Panel>
        {origin === "ai" && (
          <Notice title="Demonstration script writer">
            Until the AI service is connected, scripts come from a library written for each trade. You can
            edit every word in the next step.
          </Notice>
        )}
        {origin === "template" && (
          <Async query={templates}>
            {(list) => (
              <TemplatePicker
                templates={list}
                value={chosenTemplate}
                onChange={setTemplate}
                durationSec={durationSec}
              />
            )}
          </Async>
        )}
        {origin === "upload" && (
          <Panel className="p-5">
            <h2 className="text-[0.9375rem] font-semibold">Your video</h2>
            <p className="mt-1 mb-4 text-sm text-ink-2">
              MP4, MOV or WebM, up to 500 MB. Use 1920 × 1080 with clear sound. It must be exactly 15 or 30
              seconds.
            </p>
            {video && (
              <div className="mb-4 max-w-xl">
                <UploadedVideo asset={video} />
              </div>
            )}
            <UploadButton kinds={["video"]} onUploaded={setVideo}>
              {video ? "Choose a different video" : "Choose a video"}
            </UploadButton>
            {missing.video && !video && (
              <p role="alert" className="mt-2 text-[0.8125rem] font-medium text-critical">
                {missing.video}
              </p>
            )}
          </Panel>
        )}
        <Button type="submit" size="lg" loading={create.isPending}>
          {origin === "ai"
            ? "Write my commercial"
            : origin === "template"
              ? "Use this template"
              : "Add commercial"}
        </Button>
      </form>
    </>
  );
}
