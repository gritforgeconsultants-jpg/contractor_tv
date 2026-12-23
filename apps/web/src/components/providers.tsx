"use client";
import { ApiError } from "@ctv/contracts";
import { Toaster, TooltipProvider } from "@ctv/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type CSSProperties, type ReactNode } from "react";

/** The library defaults fall short of 4.5:1 contrast. */
const toastColors = {
  "--success-text": "#047857",
  "--error-text": "#b42318",
  "--warning-text": "#92500a",
  "--info-text": "#174bd6",
} as CSSProperties;
const permanent = ["unauthenticated", "forbidden", "not_found", "validation_failed", "conflict"];
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Retrying a 404 or 403 only delays the message.
        retry: (count, e) => count < 1 && !(e instanceof ApiError && permanent.includes(e.code)),
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        style={toastColors}
        toastOptions={{ style: { fontFamily: "var(--font-sans)" } }}
      />
    </QueryClientProvider>
  );
}
