import type { SaveState } from "@/lib/use-autosave";

const text: Record<SaveState, string> = {
  idle: "",
  saving: "Saving…",
  saved: "All changes saved",
  error: "Not saved. We will try again when you make a change.",
};
export function SaveStatus({ state }: { state: SaveState }) {
  return (
    <span
      role="status"
      className={`text-[0.8125rem] ${state === "error" ? "font-medium text-critical" : "text-ink-3"}`}
    >
      {text[state]}
    </span>
  );
}
