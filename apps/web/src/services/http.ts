import { ApiError, ApiErrorBody, type ApiErrorCode } from "@ctv/contracts";
import type { Transport } from "./client";

const codeByStatus: Record<number, ApiErrorCode> = {
  401: "unauthenticated",
  402: "payment_required",
  403: "forbidden",
  404: "not_found",
  409: "conflict",
  422: "validation_failed",
  429: "rate_limited",
  503: "unavailable",
};

/** Talks to the real backend. Everything it needs to know comes from the endpoint registry. */
export function createHttpTransport(
  baseUrl: string,
  fetcher: typeof fetch = (...args) => fetch(...args),
): Transport {
  return async ({ endpoint, input }) => {
    const rest: Record<string, unknown> = { ...(input as object | undefined) };
    const path = endpoint.path.replace(/:(\w+)/g, (_, key: string) => {
      const value = String(rest[key]);
      // The id stays in PUT/PATCH/POST bodies too, because the shared input schema requires it.
      if (endpoint.method === "GET" || endpoint.method === "DELETE") delete rest[key];
      return encodeURIComponent(value);
    });
    const hasBody = endpoint.method !== "GET" && endpoint.method !== "DELETE";
    const query = new URLSearchParams();
    if (!hasBody)
      for (const [k, v] of Object.entries(rest)) if (v !== undefined && v !== null) query.set(k, String(v));

    let response: Response;
    try {
      response = await fetcher(`${baseUrl}${path}${query.size ? `?${query}` : ""}`, {
        method: endpoint.method,
        credentials: "include",
        headers: hasBody ? { "Content-Type": "application/json" } : undefined,
        body: hasBody ? JSON.stringify(input ?? {}) : undefined,
      });
    } catch {
      throw new ApiError(
        "unavailable",
        "We could not reach ContractorTV. Check your connection and try again.",
      );
    }
    const body: unknown = await response.json().catch(() => undefined);
    if (response.ok) return body;
    const parsed = ApiErrorBody.safeParse(body);
    if (parsed.success) {
      const { code, message, fieldErrors, requestId } = parsed.data.error;
      throw new ApiError(code, message, fieldErrors, requestId);
    }
    throw new ApiError(
      codeByStatus[response.status] ?? "internal",
      "Something went wrong on our side. Please try again.",
    );
  };
}
