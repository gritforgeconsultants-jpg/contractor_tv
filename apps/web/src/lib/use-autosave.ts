"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Saves the latest value after a pause in changes. Saves never overlap: a change made during a save is sent
 * afterwards, so an older write cannot land on top of a newer one.
 */
export function useAutosave<T>(save: (value: T) => Promise<unknown>, delay = 700) {
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef<{ value: T } | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    if (running.current) {
      await running.current;
      return pending.current ? flush() : undefined;
    }
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    setState("saving");
    let failed: unknown;
    running.current = saveRef.current(next.value).then(
      () => setState("saved"),
      (e: unknown) => {
        failed = e;
        pending.current ??= next;
        setState("error");
      },
    );
    await running.current;
    running.current = null;
    if (failed) throw failed;
    if (pending.current) return flush();
  }, []);

  const schedule = useCallback(
    (value: T) => {
      pending.current = { value };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush().catch(() => {}), delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    // Leaving the page must not lose the last few keystrokes.
    const leave = () => void flush().catch(() => {});
    const hidden = () => document.visibilityState === "hidden" && leave();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      leave();
    };
  }, [flush]);

  return { state, schedule, flush };
}
