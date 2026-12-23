"use client";
import { ApiError } from "@ctv/contracts";
import { Toaster, TooltipProvider } from "@ctv/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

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
        toastOptions={{ style: { fontFamily: "var(--font-sans)" } }}
      />
    </QueryClientProvider>
  );
}
