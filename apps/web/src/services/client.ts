import { ApiError, api as registry, type ApiClient, type Endpoint } from "@ctv/contracts";
import { z } from "zod";

/** Moves one validated call. Adapters implement only this. */
export type Transport = (call: {
  group: string;
  name: string;
  endpoint: Endpoint;
  input: unknown;
}) => Promise<unknown>;

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}

/** Builds the full typed client from the registry, validating both directions around any transport. */
export function createClient(getTransport: () => Promise<Transport>): ApiClient {
  const client: Record<string, Record<string, unknown>> = {};
  for (const [group, endpoints] of Object.entries(registry)) {
    client[group] = {};
    for (const [name, endpoint] of Object.entries(endpoints as Record<string, Endpoint>)) {
      client[group][name] = async (raw?: unknown) => {
        const input = endpoint.input.safeParse(raw);
        if (!input.success) {
          const fields = fieldErrors(input.error);
          throw new ApiError(
            "validation_failed",
            Object.values(fields)[0] ?? "Check the highlighted fields.",
            fields,
          );
        }
        const transport = await getTransport();
        const result = await transport({ group, name, endpoint, input: input.data });
        const output = endpoint.output.safeParse(result);
        if (!output.success) {
          console.error(
            `[contract] ${group}.${name} returned an unexpected shape`,
            z.prettifyError(output.error),
          );
          throw new ApiError("internal", "We received data we did not expect. Please try again.");
        }
        return output.data;
      };
    }
  }
  return client as unknown as ApiClient;
}
