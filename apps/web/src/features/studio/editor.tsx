"use client";
import { voiceoverFit, type Asset, type Backdrop, type Creative, type Scene } from "@ctv/contracts";
import {
  Badge,
  Button,
  CheckField,
  Dialog,
  Field,
  Input,
  Meter,
  Notice,
  Panel,
  Segmented,
  Select,
  Slider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
  toast,
} from "@ctv/ui";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Copy, Download, FileVideo, Sparkles, Trash2, Tv, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Async } from "@/components/async";
import { ColorField } from "@/components/color-field";
import { Facts, PageHeader } from "@/components/page";
import { SaveStatus } from "@/components/save-status";
import { CreativeStatusBadge } from "@/components/status";
import { UploadButton } from "@/components/upload-button";
import { objectiveLabel } from "@/lib/labels";
import { useAutosave } from "@/lib/use-autosave";
import { api } from "@/services";
import { errorMessage, keys, useAction, useAssets, useVoices } from "@/services/queries";
import { canSpeak, playMusic, speak, stopSpeaking } from "./audio";
import { recordDraft, saveBlob } from "./export-draft";
import { CommercialFrame, CommercialPlayer, UploadedVideo, useMedia, usePlayback } from "./player";
import { canDownloadDraft, sceneAt, totalDuration } from "./render";
import { fitScenes, renderProblems } from "./scenes";
import { Timeline } from "./timeline";

const backdrops: { value: Backdrop; label: string }[] = [
  { value: "home_day", label: "Home, sunny" },
  { value: "home_storm", label: "Home, storm" },
  { value: "roofline", label: "Roof work" },
  { value: "interior_day", label: "Inside, day" },
  { value: "interior_night", label: "Inside, night" },
  { value: "yard", label: "Backyard" },
  { value: "work_van", label: "Work van" },
  { value: "brand", label: "Brand card" },
];
const noAssets: Asset[] = [];

function Library({
  creative,
  scene,
  assets,
  onPick,
}: {
  creative: Creative;
  scene: Scene;
  assets: Asset[];
  onPick: (p: Partial<Scene>) => void;
}) {
  const remove = useAction((client, id: string) => client.assets.remove({ id }), {
    success: "File deleted.",
  });
  const mine = assets.filter((a) => a.kind !== "logo");
  const tile =
    "block w-full overflow-hidden rounded-lg border border-line text-left text-xs hover:border-line-strong";
  return (
    <Panel className="p-4">
      <h2 className="text-[0.9375rem] font-semibold">Scene picture</h2>
      <p className="mt-0.5 mb-3 text-[0.8125rem] text-ink-3">
        Real job photos earn more trust than illustrations.
      </p>
      <UploadButton
        kinds={["photo", "video"]}
        multiple
        size="sm"
        className="w-full"
        onUploaded={(a) => onPick({ assetId: a.id })}
      >
        Add photos or video
      </UploadButton>
      {mine.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 text-[0.8125rem] font-semibold">Your files</h3>
          <ul className="grid grid-cols-2 gap-2">
            {mine.map((a) => (
              <li key={a.id} className="relative">
                <button
                  type="button"
                  aria-pressed={scene.assetId === a.id}
                  onClick={() => onPick({ assetId: a.id })}
                  className={cn(tile, scene.assetId === a.id && "border-brand ring-1 ring-brand")}
                >
                  {a.kind === "photo" ? (
                    // eslint-disable-next-line @next/next/no-img-element -- signed or in-browser URL, not an optimizable asset
                    <img src={a.url} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    <span className="grid aspect-video place-items-center bg-navy-900 text-white">
                      <FileVideo className="size-5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="block truncate px-2 py-1.5">{a.name}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${a.name}`}
                  onClick={() => remove.mutate(a.id)}
                  className="absolute top-1 right-1 grid size-6 place-items-center rounded-md bg-navy-950/75 text-white hover:bg-critical"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-4 mb-2 text-[0.8125rem] font-semibold">Illustrations</h3>
      <ul className="grid grid-cols-2 gap-2">
        {backdrops.map((b) => {
          const on = !scene.assetId && scene.backdrop === b.value;
          return (
            <li key={b.value}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPick({ backdrop: b.value, assetId: null })}
                className={cn(tile, on && "border-brand ring-1 ring-brand")}
              >
                <BackdropThumb creative={creative} backdrop={b.value} />
                <span className="block truncate px-2 py-1.5">{b.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
function BackdropThumb({ creative, backdrop }: { creative: Creative; backdrop: Backdrop }) {
  const { brandColors, businessName } = creative;
  const c = useMemo(
    () => ({
      brandColors,
      businessName,
      phone: "",
      qrUrl: "",
      logoAssetId: null,
      scenes: [
        {
          id: "b",
          label: "",
          durationSec: 5,
          backdrop,
          assetId: null,
          headline: "",
          subline: "",
          voiceover: "",
          textPosition: "bottom" as const,
          showLogo: false,
          showPhone: false,
          showQr: false,
        },
      ],
    }),
    [brandColors, businessName, backdrop],
  );
  return <CommercialFrame creative={c} className="rounded-none" />;
}

function VoiceoverFit({ scene }: { scene: Pick<Scene, "voiceover" | "durationSec"> }) {
  const fit = voiceoverFit(scene.voiceover, scene.durationSec);
  return (
    <span className={fit.fits ? "" : "font-medium text-critical"}>
      {fit.words} words, about {fit.seconds.toFixed(1)} of {scene.durationSec} seconds.
      {!fit.fits && " Too long to read comfortably."}
    </span>
  );
}

function SceneSettings({
  scene,
  count,
  onChange,
  onDelete,
}: {
  scene: Scene;
  count: number;
  onChange: (p: Partial<Scene>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-4">
      <Field label="Headline on screen">
        <Input
          value={scene.headline}
          maxLength={60}
          onChange={(e) => onChange({ headline: e.target.value })}
        />
      </Field>
      <Field label="Smaller text" optional>
        <Input value={scene.subline} maxLength={90} onChange={(e) => onChange({ subline: e.target.value })} />
      </Field>
      <Field label="Voiceover" hint={<VoiceoverFit scene={scene} />}>
        <Textarea
          rows={3}
          value={scene.voiceover}
          maxLength={400}
          onChange={(e) => onChange({ voiceover: e.target.value })}
        />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Text position</p>
        <Segmented
          label="Text position"
          value={scene.textPosition}
          onChange={(textPosition) => onChange({ textPosition })}
          options={[
            { value: "top", label: "Top" },
            { value: "center", label: "Middle" },
            { value: "bottom", label: "Bottom" },
          ]}
        />
      </div>
      <div>
        <div className="flex justify-between text-sm">
          <span className="font-semibold">Scene length</span>
          <span className="tabular-nums">{scene.durationSec} seconds</span>
        </div>
        <Slider
          label="Scene length in seconds"
          min={1}
          max={15}
          step={0.5}
          value={[scene.durationSec]}
          onValueChange={([durationSec]) => onChange({ durationSec })}
        />
      </div>
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">Show in this scene</legend>
        <CheckField
          label="Logo or business name"
          checked={scene.showLogo}
          onCheckedChange={(showLogo) => onChange({ showLogo })}
        />
        <CheckField
          label="Phone number"
          checked={scene.showPhone}
          onCheckedChange={(showPhone) => onChange({ showPhone })}
        />
        <CheckField
          label="QR code"
          hint="Keep it up for at least 5 seconds so people can scan it."
          checked={scene.showQr}
          onCheckedChange={(showQr) => onChange({ showQr })}
        />
      </fieldset>
      <Field label="Scene name">
        <Input value={scene.label} maxLength={40} onChange={(e) => onChange({ label: e.target.value })} />
      </Field>
      <Button variant="dangerOutline" size="sm" disabled={count <= 1} onClick={onDelete}>
        <Trash2 /> Delete scene
      </Button>
    </div>
  );
}

function ScriptSettings({
  creative,
  onScenes,
  beforeGenerate,
}: {
  creative: Creative;
  onScenes: (s: Scene[]) => void;
  beforeGenerate: () => Promise<void>;
}) {
  const [tone, setTone] = useState<"trustworthy" | "urgent" | "friendly">("trustworthy");
  const [keyPoints, setKeyPoints] = useState("");
  const [undo, setUndo] = useState<Scene[] | null>(null);
  const generate = useAction(
    async (client, _: void) => {
      await beforeGenerate();
      return client.creatives.generateScript({ creativeId: creative.id, tone, keyPoints });
    },
    {
      success: "New script ready. Read it aloud before you render.",
      onSuccess: ({ scenes }) => {
        setUndo(creative.scenes);
        onScenes(scenes);
      },
    },
  );
  return (
    <div className="space-y-4">
      <Field label="Tone">
        <Select value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
          <option value="trustworthy">Trustworthy</option>
          <option value="friendly">Friendly</option>
          <option value="urgent">Urgent</option>
        </Select>
      </Field>
      <Field
        label="Something to mention"
        optional
        hint="Only claims you can prove. Skip words like best or cheapest."
      >
        <Textarea
          rows={2}
          value={keyPoints}
          maxLength={500}
          onChange={(e) => setKeyPoints(e.target.value)}
          placeholder="Family owned since 1998"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={generate.isPending} onClick={() => generate.mutate()}>
          <Sparkles /> Write a new script
        </Button>
        {undo && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onScenes(undo);
              setUndo(null);
            }}
          >
            Bring back the old one
          </Button>
        )}
      </div>
      <p className="text-[0.8125rem] text-ink-3">
        Replaces every scene. Demonstration mode uses prewritten scripts.
      </p>
      <ol className="space-y-4 border-t border-line pt-4">
        {creative.scenes.map((s, i) => (
          <li key={s.id}>
            <Field label={`${i + 1}. ${s.label}`} hint={<VoiceoverFit scene={s} />}>
              <Textarea
                rows={2}
                value={s.voiceover}
                maxLength={400}
                onChange={(e) =>
                  onScenes(
                    creative.scenes.map((x) => (x.id === s.id ? { ...x, voiceover: e.target.value } : x)),
                  )
                }
              />
            </Field>
          </li>
        ))}
      </ol>
    </div>
  );
}

function BrandSettings({
  creative,
  assets,
  onChange,
}: {
  creative: Creative;
  assets: Asset[];
  onChange: (p: Partial<Creative>) => void;
}) {
  const voices = useVoices().data;
  const logos = assets.filter((a) => a.kind === "logo");
  const stopRef = useRef<() => void>(null);
  useEffect(
    () => () => {
      stopRef.current?.();
      stopSpeaking();
    },
    [],
  );
  const colors = creative.brandColors;
  return (
    <div className="space-y-4">
      <Field label="Business name on screen">
        <Input
          value={creative.businessName}
          maxLength={80}
          onChange={(e) => onChange({ businessName: e.target.value })}
        />
      </Field>
      <Field label="Phone number on screen" hint="Use your campaign's tracking number, so calls are counted.">
        <Input
          value={creative.phone}
          maxLength={24}
          inputMode="tel"
          onChange={(e) => onChange({ phone: e.target.value })}
        />
      </Field>
      <Field label="QR code link" hint="Add a campaign tag to the address to measure scans.">
        <Input
          value={creative.qrUrl}
          maxLength={300}
          inputMode="url"
          onChange={(e) => onChange({ qrUrl: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <ColorField
          label="Main color"
          value={colors.primary}
          onChange={(primary) => onChange({ brandColors: { ...colors, primary } })}
        />
        <ColorField
          label="Accent color"
          value={colors.secondary}
          onChange={(secondary) => onChange({ brandColors: { ...colors, secondary } })}
        />
      </div>
      <Field label="Logo">
        <Select
          value={creative.logoAssetId ?? ""}
          onChange={(e) => onChange({ logoAssetId: e.target.value || null })}
        >
          <option value="">Business name in text</option>
          {logos.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
      </Field>
      <UploadButton kinds={["logo"]} size="sm" onUploaded={(a) => onChange({ logoAssetId: a.id })}>
        Upload logo
      </UploadButton>
      <Field label="Voice">
        <Select value={creative.voiceId} onChange={(e) => onChange({ voiceId: e.target.value })}>
          {voices?.voices.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}: {v.description.toLowerCase()}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Music" hint={voices?.music.find((m) => m.id === creative.musicId)?.license}>
        <Select value={creative.musicId} onChange={(e) => onChange({ musicId: e.target.value })}>
          {voices?.music.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}: {m.mood.toLowerCase()}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            canSpeak()
              ? speak(
                  `Hi, this is ${creative.businessName}. How can we help?`,
                  voices?.voices.find((v) => v.id === creative.voiceId),
                )
              : toast.error("This browser has no voice preview.")
          }
        >
          <Volume2 /> Hear voice
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={creative.musicId === "mus_none"}
          onClick={() => {
            stopRef.current?.();
            stopRef.current = playMusic(creative.musicId);
            setTimeout(stopRef.current, 6000);
          }}
        >
          <Volume2 /> Hear music
        </Button>
      </div>
      <p className="text-[0.8125rem] text-ink-3">
        Previews use your device&apos;s voice and simple tones. The final render uses licensed audio.
      </p>
    </div>
  );
}

function RejectDialog({
  id,
  open,
  onOpenChange,
}: {
  id: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const reject = useAction((client, r: string) => client.creatives.reject({ id, reason: r }), {
    success: "Sent back for changes.",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="What should change?"
      description="The commercial goes back to editing with your note."
      footer={
        <Button loading={reject.isPending} onClick={() => reject.mutate(reason)}>
          Request changes
        </Button>
      }
    >
      <Field label="Your note">
        <Textarea
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="The phone number should stay on screen longer."
        />
      </Field>
    </Dialog>
  );
}

function DownloadButton({ creative, assets }: { creative: Creative; assets: Asset[] }) {
  const [progress, setProgress] = useState<number | null>(null);
  const media = useMedia(creative, assets);
  if (creative.masterUrl)
    return (
      <Button asChild variant="secondary">
        <a href={creative.masterUrl} download>
          <Download /> Download
        </a>
      </Button>
    );
  if (creative.origin === "upload") return null;
  return (
    <Button
      variant="secondary"
      loading={progress !== null}
      disabled={!canDownloadDraft()}
      onClick={() => {
        setProgress(0);
        recordDraft(creative, media, setProgress)
          .then((blob) => {
            saveBlob(blob, `${creative.name.replace(/[^\w-]+/g, "-").toLowerCase()}-draft.webm`);
            toast.success("Draft downloaded. It is silent and marked as a preview.");
          })
          .catch((e: unknown) => toast.error(errorMessage(e)))
          .finally(() => setProgress(null));
      }}
    >
      {progress === null ? (
        <>
          <Download /> Download draft
        </>
      ) : (
        `Recording ${Math.round(progress * 100)}%`
      )}
    </Button>
  );
}

function useSound(creative: Creative, index: number, playing: boolean, on: boolean) {
  const voices = useVoices().data;
  const text = creative.scenes[index]?.voiceover ?? "";
  const voice = voices?.voices.find((v) => v.id === creative.voiceId);
  const active = on && playing;
  useEffect(() => {
    if (!active) return;
    speak(text, voice);
    return () => void stopSpeaking();
  }, [active, index, text, voice]);
  useEffect(() => (active ? playMusic(creative.musicId) : undefined), [active, creative.musicId]);
}

/** Read-only view for anything that is rendering, waiting for approval or approved. */
function Review({
  creative,
  assets,
  campaign,
}: {
  creative: Creative;
  assets: Asset[];
  campaign: string | null;
}) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [sound, setSound] = useState(false);
  const playback = usePlayback(totalDuration(creative.scenes));
  useSound(creative, sceneAt(creative.scenes, playback.time).index, playback.playing, sound);
  const approve = useAction((client, id: string) => client.creatives.approve({ id }), {
    success: "Approved. Our team will review it before it can air.",
  });
  const copy = useAction((client, id: string) => client.creatives.duplicate({ id }), {
    onSuccess: (c) => router.push(`/studio/${c.id}`),
  });
  const working = creative.status === "queued" || creative.status === "rendering";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Panel className="p-4">
        {creative.origin === "upload" ? (
          <UploadedVideo asset={assets.find((a) => a.id === creative.videoAssetId)} />
        ) : (
          <CommercialPlayer
            creative={creative}
            assets={assets}
            playback={playback}
            extra={<SoundToggle on={sound} onChange={setSound} />}
          />
        )}
      </Panel>
      <div className="space-y-4">
        {working && (
          <Panel className="p-5" role="status">
            <h2 className="text-[0.9375rem] font-semibold">Rendering your commercial</h2>
            <p className="mt-1 mb-3 text-sm text-ink-2">
              You can leave this page. We will let you know on the dashboard.
            </p>
            <Meter value={creative.renderProgress ?? 0} label="Render progress" />
          </Panel>
        )}
        {creative.status === "ready_for_approval" && (
          <Panel className="p-5">
            <h2 className="text-[0.9375rem] font-semibold">Ready for your approval</h2>
            <p className="mt-1 text-sm text-ink-2">
              Watch the whole thing. Check the spelling, the phone number and the offer.
            </p>
            <div className="mt-4 grid gap-2">
              <Button loading={approve.isPending} onClick={() => approve.mutate(creative.id)}>
                Approve commercial
              </Button>
              <Button variant="secondary" onClick={() => setRejecting(true)}>
                Request changes
              </Button>
            </div>
          </Panel>
        )}
        {creative.status === "approved" && (
          <Panel className="p-5">
            <h2 className="text-[0.9375rem] font-semibold">You approved this commercial</h2>
            <p className="mt-1 text-sm text-ink-2">
              {creative.platformReview === "approved"
                ? "Our team approved it too."
                : "Our team is reviewing it. You can already add it to a campaign."}{" "}
              It is locked, so what airs is what you approved.
            </p>
            <div className="mt-4 grid gap-2">
              <Button asChild>
                <Link
                  href={
                    campaign ? `/campaigns/new?draft=${campaign}` : `/campaigns/new?creative=${creative.id}`
                  }
                >
                  <Tv /> {campaign ? "Back to your campaign" : "Use in a campaign"}
                </Link>
              </Button>
              <DownloadButton creative={creative} assets={assets} />
              <Button variant="secondary" loading={copy.isPending} onClick={() => copy.mutate(creative.id)}>
                <Copy /> Edit a copy
              </Button>
            </div>
          </Panel>
        )}
        <Panel className="px-5 py-3">
          <Facts
            items={[
              ["Length", `${creative.durationSec} seconds`],
              ["Goal", objectiveLabel[creative.objective]],
              ["Offer", creative.offer || "None"],
              ["Phone on screen", creative.phone || "None"],
              ["QR code link", creative.qrUrl || "None"],
              [
                "Platform review",
                {
                  not_submitted: "Not started",
                  pending: "In progress",
                  approved: "Approved",
                  rejected: "Rejected",
                }[creative.platformReview],
              ],
            ]}
          />
        </Panel>
      </div>
      <RejectDialog id={creative.id} open={rejecting} onOpenChange={setRejecting} />
    </div>
  );
}

function SoundToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={on}
      aria-label="Preview sound"
      onClick={() => onChange(!on)}
    >
      {on ? <Volume2 /> : <VolumeX />}
    </Button>
  );
}

function Editor({ initial, assets }: { initial: Creative; assets: Asset[] }) {
  const [creative, setCreative] = useState(initial);
  const [selected, setSelected] = useState(0);
  const [sound, setSound] = useState(false);
  const revision = useRef(initial.revision);
  const autosave = useAutosave(async (c: Creative) => {
    const saved = await api.creatives.save({ ...c, revision: revision.current });
    revision.current = saved.revision;
  });
  const playback = usePlayback(totalDuration(creative.scenes));
  const playingIndex = sceneAt(creative.scenes, playback.time).index;
  const index = Math.min(playback.playing ? playingIndex : selected, creative.scenes.length - 1);
  const scene = creative.scenes[index]!;
  useSound(creative, playingIndex, playback.playing, sound);

  function update(patch: Partial<Creative>) {
    const next = { ...creative, ...patch };
    setCreative(next);
    autosave.schedule(next);
  }
  function select(i: number, scenes = creative.scenes) {
    setSelected(i);
    playback.seek(totalDuration(scenes.slice(0, i)));
  }
  const setScene = (patch: Partial<Scene>) =>
    update({ scenes: creative.scenes.map((s) => (s.id === scene.id ? { ...s, ...patch } : s)) });
  function setScenes(scenes: Scene[], next: number) {
    update({ scenes });
    select(next, scenes);
  }
  const render = useAction(
    async (client, id: string) => {
      await autosave.flush();
      return client.creatives.requestRender({ id });
    },
    { success: "Render started." },
  );
  const problems = renderProblems(creative);
  const long = creative.scenes.filter((s) => !voiceoverFit(s.voiceover, s.durationSec).fits);
  const wrongTotal = Math.abs(totalDuration(creative.scenes) - creative.durationSec) > 0.01;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          aria-label="Commercial name"
          value={creative.name}
          maxLength={80}
          onChange={(e) => update({ name: e.target.value })}
          className="max-w-xs font-semibold"
        />
        <Badge>{creative.durationSec} seconds</Badge>
        <CreativeStatusBadge status={creative.status} />
        <SaveStatus state={autosave.state} />
        <Button
          className="ml-auto"
          loading={render.isPending}
          disabled={problems.length > 0}
          onClick={() => render.mutate(creative.id)}
        >
          Request render
        </Button>
      </div>
      <div className="space-y-3 [&>*:last-child]:mb-4">
        {creative.rejectionReason && (
          <Notice tone="critical" title="Changes requested">
            {creative.rejectionReason}
          </Notice>
        )}
        {problems.map((p) => (
          <Notice
            key={p}
            tone="caution"
            action={
              wrongTotal && p.startsWith("Scenes") ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => update({ scenes: fitScenes(creative.scenes, creative.durationSec) })}
                >
                  Fit to {creative.durationSec} seconds
                </Button>
              ) : undefined
            }
          >
            {p}
          </Notice>
        ))}
        {long.length > 0 && (
          <Notice tone="caution">
            The voiceover runs long in {long.map((s) => `"${s.label}"`).join(", ")}. Shorten the words or
            lengthen the scene.
          </Notice>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[17rem_minmax(0,1fr)_21rem]">
        <div className="space-y-5 2xl:col-start-2">
          <Panel className="p-4">
            <CommercialPlayer
              creative={creative}
              assets={assets}
              playback={playback}
              extra={<SoundToggle on={sound} onChange={setSound} />}
            />
          </Panel>
          <Panel className="p-4">
            <Timeline
              creative={creative}
              assets={assets}
              selected={index}
              time={playback.time}
              onSelect={select}
              onChange={setScenes}
            />
          </Panel>
        </div>
        <Panel className="px-4 pt-1 pb-4 2xl:col-start-3">
          <Tabs defaultValue="scene">
            <TabsList className="mb-4">
              <TabsTrigger value="scene">Scene {index + 1}</TabsTrigger>
              <TabsTrigger value="script">Script</TabsTrigger>
              <TabsTrigger value="brand">Brand and sound</TabsTrigger>
            </TabsList>
            <TabsContent value="scene">
              <SceneSettings
                scene={scene}
                count={creative.scenes.length}
                onChange={setScene}
                onDelete={() => {
                  const scenes = creative.scenes.filter((s) => s.id !== scene.id);
                  setScenes(scenes, Math.max(0, index - 1));
                }}
              />
            </TabsContent>
            <TabsContent value="script">
              <ScriptSettings
                creative={creative}
                beforeGenerate={() => autosave.flush()}
                onScenes={(scenes) => update({ scenes })}
              />
            </TabsContent>
            <TabsContent value="brand">
              <BrandSettings creative={creative} assets={assets} onChange={update} />
            </TabsContent>
          </Tabs>
        </Panel>
        <div className="lg:col-span-2 2xl:col-span-1 2xl:col-start-1 2xl:row-start-1">
          <Library creative={creative} scene={scene} assets={assets} onPick={setScene} />
        </div>
      </div>
    </>
  );
}

export function StudioScreen({ id }: { id: string }) {
  const campaign = useSearchParams().get("campaign");
  const query = useQuery({
    queryKey: [...keys.creatives, id],
    queryFn: () => api.creatives.get({ id }),
    refetchInterval: (q) =>
      q.state.data?.status === "queued" || q.state.data?.status === "rendering" ? 1_000 : false,
  });
  const assets = useAssets().data ?? noAssets;
  return (
    <Async query={query}>
      {(c) => {
        const editable = ["draft", "rejected", "render_failed"].includes(c.status) && c.origin !== "upload";
        return (
          <>
            <PageHeader
              back={
                <Link href="/studio" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">
                  <ArrowLeft className="size-4" /> Commercials
                </Link>
              }
              title={
                editable ? (
                  "Edit commercial"
                ) : (
                  <span className="flex flex-wrap items-center gap-3">
                    {c.name} <CreativeStatusBadge status={c.status} />
                  </span>
                )
              }
            />
            {/* Remount only when the mode changes, so a refetch never discards typing. */}
            {editable ? (
              <Editor key={`${c.id}-edit`} initial={c} assets={assets} />
            ) : (
              <Review key={`${c.id}-review`} creative={c} assets={assets} campaign={campaign} />
            )}
          </>
        );
      }}
    </Async>
  );
}
