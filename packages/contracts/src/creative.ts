import { z } from "zod";
import { BrandColors, CampaignObjective } from "./account";
import { Id, Industry, IsoDateTime } from "./common";

export const Asset = z.object({
  id: Id,
  kind: z.enum(["photo", "video", "logo"]),
  name: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  /** Short-lived signed URL in production. */
  url: z.string(),
  status: z.enum(["uploading", "ready", "failed"]),
  createdAt: IsoDateTime,
});
export type Asset = z.infer<typeof Asset>;

export const UPLOAD_LIMITS = {
  photo: { maxBytes: 15_000_000, mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
  /** SVG is excluded deliberately: it can carry script. */
  logo: { maxBytes: 5_000_000, mimeTypes: ["image/png", "image/jpeg", "image/webp"] },
  video: { maxBytes: 500_000_000, mimeTypes: ["video/mp4", "video/quicktime", "video/webm"] },
} as const;

export const CreateUploadInput = z
  .object({
    kind: z.enum(["photo", "video", "logo"]),
    name: z.string().min(1).max(200),
    mimeType: z.string(),
    sizeBytes: z.number().int().positive(),
  })
  .superRefine((v, ctx) => {
    const limit = UPLOAD_LIMITS[v.kind];
    if (!(limit.mimeTypes as readonly string[]).includes(v.mimeType))
      ctx.addIssue({
        code: "custom",
        path: ["mimeType"],
        message: `${v.name} is not a supported file type.`,
      });
    if (v.sizeBytes > limit.maxBytes)
      ctx.addIssue({
        code: "custom",
        path: ["sizeBytes"],
        message: `${v.name} is larger than ${Math.round(limit.maxBytes / 1e6)} MB.`,
      });
  });

/** Illustrated backdrops the renderer can draw without any uploaded media. */
export const Backdrop = z.enum([
  "home_day",
  "home_storm",
  "roofline",
  "interior_day",
  "interior_night",
  "yard",
  "work_van",
  "brand",
]);
export type Backdrop = z.infer<typeof Backdrop>;

export const Scene = z.object({
  id: Id,
  label: z.string().max(40),
  durationSec: z.number().min(1).max(20),
  backdrop: Backdrop,
  /** When set, the uploaded asset replaces the backdrop. */
  assetId: Id.nullable(),
  headline: z.string().max(60),
  subline: z.string().max(90),
  voiceover: z.string().max(400),
  textPosition: z.enum(["top", "center", "bottom"]),
  showLogo: z.boolean(),
  showPhone: z.boolean(),
  showQr: z.boolean(),
});
export type Scene = z.infer<typeof Scene>;

export const CreativeStatus = z.enum([
  "draft",
  "queued",
  "rendering",
  "render_failed",
  "ready_for_approval",
  "approved",
  "rejected",
]);
export type CreativeStatus = z.infer<typeof CreativeStatus>;

export const Creative = z.object({
  id: Id,
  name: z.string().trim().min(2, "Name this commercial").max(80),
  origin: z.enum(["ai", "template", "upload"]),
  industry: Industry,
  objective: CampaignObjective,
  durationSec: z.union([z.literal(15), z.literal(30)]),
  businessName: z.string().max(80),
  phone: z.string().max(24),
  qrUrl: z.string().max(300),
  offer: z.string().max(120),
  brandColors: BrandColors,
  logoAssetId: Id.nullable(),
  voiceId: Id,
  musicId: Id,
  scenes: z.array(Scene).max(8),
  /** Set when origin is "upload". */
  videoAssetId: Id.nullable(),
  status: CreativeStatus,
  renderProgress: z.number().min(0).max(100).nullable(),
  /** Broadcast master. Null until rendered by the backend. */
  masterUrl: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  platformReview: z.enum(["not_submitted", "pending", "approved", "rejected"]),
  /** Bumped on every save. Send it back; a stale revision gets `conflict`. */
  revision: z.number().int().nonnegative(),
  updatedAt: IsoDateTime,
});
export type Creative = z.infer<typeof Creative>;

export const CreativeTemplate = z.object({
  id: Id,
  name: z.string(),
  industry: Industry,
  description: z.string(),
  durations: z.array(z.union([z.literal(15), z.literal(30)])),
  scenes: z.object({ s15: z.array(Scene), s30: z.array(Scene) }),
});
export type CreativeTemplate = z.infer<typeof CreativeTemplate>;

export const VoiceOption = z.object({
  id: Id,
  name: z.string(),
  description: z.string(),
  pitch: z.number(),
  rate: z.number(),
});
export type VoiceOption = z.infer<typeof VoiceOption>;
export const MusicOption = z.object({ id: Id, name: z.string(), mood: z.string(), license: z.string() });
export type MusicOption = z.infer<typeof MusicOption>;

export const CreateCreativeInput = z.object({
  name: z.string().trim().min(2, "Name this commercial").max(80),
  origin: z.enum(["ai", "template", "upload"]),
  templateId: Id.optional(),
  videoAssetId: Id.optional(),
  durationSec: z.union([z.literal(15), z.literal(30)]),
  objective: CampaignObjective,
  offer: z.string().max(120).default(""),
});

export const GenerateScriptInput = z.object({
  creativeId: Id,
  tone: z.enum(["trustworthy", "urgent", "friendly"]),
  keyPoints: z.string().max(500).default(""),
});

/** Voiceover pacing: about 2.5 words per second is a comfortable read. */
export const WORDS_PER_SECOND = 2.5;
export function voiceoverFit(text: string, durationSec: number) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const seconds = words / WORDS_PER_SECOND;
  return { words, seconds, fits: seconds <= durationSec + 0.25 };
}
