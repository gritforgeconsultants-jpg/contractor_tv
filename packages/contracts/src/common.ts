import { z } from "zod";

/** Opaque identifier. Never parse meaning out of an id. */
export const Id = z.string().min(1).max(64);
/** Calendar date in the account's timezone, YYYY-MM-DD. */
export const IsoDate = z.iso.date();
/** UTC instant. */
export const IsoDateTime = z.iso.datetime();
/** All money is integer US cents. Floating point dollars never cross the wire. */
export const Cents = z.number().int().nonnegative();
export const SignedCents = z.number().int();

export const Phone = z
  .string()
  .trim()
  .regex(/^\+?1?[\s.-]?\(?[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/, "Enter a 10-digit US phone number");
export const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color, like #1F5EFF");
/** Accepts "example.com" and normalizes it to https. Only http(s) survives, so it is safe to render as a link. */
export const WebUrl = z
  .string()
  .trim()
  .transform((v) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v))
  .pipe(
    z.url({
      protocol: /^https?$/,
      hostname: z.regexes.domain,
      error: "Enter a web address, like example.com",
    }),
  );

export const Ok = z.object({ ok: z.literal(true) });
export const ById = z.object({ id: Id });

export const Industry = z.enum([
  "roofing",
  "hvac",
  "plumbing",
  "electrical",
  "general",
  "landscaping",
  "restoration",
  "solar",
  "windows_doors",
  "remodeling",
  "pest_control",
  "concrete",
]);
export type Industry = z.infer<typeof Industry>;

/**
 * Where a number came from. This is the platform's honesty mechanism: the UI must
 * render provenance next to every performance metric.
 * - actual: counted by a system of record (provider delivery report, call log, invoice)
 * - estimated: a forecast or provider estimate, not a count
 * - modeled: derived by our attribution or statistical logic from partial signals
 * - unavailable: we do not have it. `value` must be null; never send 0.
 */
export const Provenance = z.enum(["actual", "estimated", "modeled", "unavailable"]);
export type Provenance = z.infer<typeof Provenance>;

export const Metric = z
  .object({
    value: z.number().nullable(),
    provenance: Provenance,
    /** Human-readable origin, e.g. "Call tracking log". */
    source: z.string(),
    /** Same metric for the preceding period of equal length. */
    previous: z.number().nullable().default(null),
    asOf: IsoDateTime.nullable().default(null),
    /** Plain-language explanation, e.g. why the metric is unavailable. */
    note: z.string().optional(),
  })
  .refine((m) => (m.provenance === "unavailable") === (m.value === null), {
    message: "value must be null exactly when provenance is unavailable",
  });
export type Metric = z.infer<typeof Metric>;

/** Uniform error envelope for every non-2xx response. */
export const ApiErrorCode = z.enum([
  "validation_failed",
  "unauthenticated",
  "forbidden",
  "not_found",
  "conflict",
  "unsupported_by_provider",
  "payment_required",
  "rate_limited",
  "unavailable",
  "internal",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCode>;
export const ApiErrorBody = z.object({
  error: z.object({
    code: ApiErrorCode,
    /** Safe to show to a contractor. No stack traces, vendor names or internals. */
    message: z.string(),
    fieldErrors: z.record(z.string(), z.string()).optional(),
    requestId: z.string().optional(),
  }),
});

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly fieldErrors?: Record<string, string>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
