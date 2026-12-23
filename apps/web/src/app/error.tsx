"use client";
import { ErrorState } from "@ctv/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center">
      <ErrorState message="This page hit an unexpected problem. Your saved work is safe." onRetry={reset} />
    </main>
  );
}
