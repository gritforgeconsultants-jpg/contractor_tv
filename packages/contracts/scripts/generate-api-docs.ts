import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { api, type Endpoint } from "../src";

const target = fileURLToPath(new URL("../../../docs/API_CONTRACTS.md", import.meta.url));

type Json = Record<string, unknown>;
/** Compact, readable type notation from JSON Schema. */
function show(s: Json | undefined, depth = 0): string {
  if (!s || Object.keys(s).length === 0) return depth ? "unknown" : "none";
  if (s.const !== undefined) return JSON.stringify(s.const);
  if (Array.isArray(s.enum)) return s.enum.map((v) => JSON.stringify(v)).join(" | ");
  const union = (s.anyOf ?? s.oneOf) as Json[] | undefined;
  if (union) return [...new Set(union.map((u) => show(u, depth + 1)))].join(" | ");
  if (s.type === "array") return `Array<${show(s.items as Json, depth + 1)}>`;
  if (s.type === "object" && s.properties) {
    if (depth >= 3) return "{ … }";
    const required = new Set((s.required as string[]) ?? []);
    const pad = "  ".repeat(depth + 1);
    const rows = Object.entries(s.properties as Record<string, Json>).map(
      ([k, v]) => `${pad}${k}${required.has(k) ? "" : "?"}: ${show(v, depth + 1)}`,
    );
    return `{\n${rows.join("\n")}\n${"  ".repeat(depth)}}`;
  }
  if (s.type === "object") return "Record<string, unknown>";
  return String(s.format ?? s.type ?? "unknown");
}
function schema(t: z.ZodType, io: "input" | "output") {
  if (t instanceof z.ZodVoid) return "none";
  return show(z.toJSONSchema(t, { io, unrepresentable: "any", reused: "inline" }) as Json);
}

const intro = `# API contracts

> Generated from \`packages/contracts/src/api.ts\` by \`pnpm docs:api\`. Do not edit by hand; CI fails if it drifts.

## Conventions

- Base path: \`/api/v1\`. JSON in, JSON out. Success returns the output type directly, without an envelope.
- **Auth**: Supabase-compatible. The backend exchanges credentials with Supabase Auth and keeps tokens in \`HttpOnly\`, \`Secure\`, \`SameSite=Lax\` cookies. The browser never sees a token. The active account comes from the session, never from a client-supplied id.
- **Access levels**: \`public\`, \`member\` (any role on the active account) and \`admin\` (\`platform_admin\` only). Client route guards are a convenience. The server must enforce access.
- **CSRF**: reject state-changing requests whose \`Origin\` is not ours.
- **Money** is integer US cents. **Dates** are \`YYYY-MM-DD\` in the account timezone. **Instants** are UTC ISO 8601.
- **Paths**: \`:name\` segments come from the input object. Remaining \`GET\` and \`DELETE\` fields go in the query string as strings; other methods send a JSON body.
- **Errors**: any non-2xx returns \`{ "error": { "code", "message", "fieldErrors"?, "requestId"? } }\`. \`message\` is shown to customers.
- **Provenance**: every \`Metric\` carries \`actual\`, \`estimated\`, \`modeled\` or \`unavailable\`. Unavailable means \`value: null\`, never zero.
- **Validate on both sides** with the same Zod schema. The client also parses responses, so contract drift fails loudly.
- \`POST /campaigns\` is idempotent on \`draftId\`: a repeat returns the campaign already created.

| code | HTTP | Meaning |
|---|---|---|
| validation_failed | 422 | Input failed schema or business rules |
| unauthenticated | 401 | No session, or it expired |
| forbidden | 403 | Role does not allow this |
| not_found | 404 | Missing, or belongs to another account |
| conflict | 409 | Stale revision, or price changed since the user saw it |
| unsupported_by_provider | 422 | The selected provider cannot do this |
| payment_required | 402 | No valid payment method or past due |
| rate_limited | 429 | Slow down |
| unavailable | 503 | Temporary outage |
| internal | 500 | Unexpected failure |
`;

let out = intro;
for (const [group, endpoints] of Object.entries(api)) {
  out += `\n## ${group}\n`;
  for (const [name, e] of Object.entries(endpoints as Record<string, Endpoint>)) {
    out += `\n### \`${e.method} ${e.path}\`\n\n${e.summary}. Client: \`api.${group}.${name}\`. Access: \`${e.auth}\`.\n\n`;
    out += `<details><summary>Input and output</summary>\n\n\`\`\`ts\n// input\n${schema(e.input, "input")}\n\n// output\n${schema(e.output, "output")}\n\`\`\`\n\n</details>\n`;
  }
}

if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) {
    console.error("docs/API_CONTRACTS.md is out of date. Run `pnpm docs:api`.");
    process.exit(1);
  }
} else {
  writeFileSync(target, out);
  console.log(`Wrote ${target}`);
}
