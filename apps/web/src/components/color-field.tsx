"use client";
import { Field, Input } from "@ctv/ui";
import { useState } from "react";

/** Swatch plus hex. Reports only complete, valid colors. */
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const valid = draft === null || /^#[0-9a-f]{6}$/i.test(draft);
  return (
    <Field label={label} error={valid ? undefined : "Use a code like #1F5EFF"}>
      <span className="flex gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={value.toLowerCase()}
          onChange={(e) => {
            setDraft(null);
            onChange(e.target.value.toUpperCase());
          }}
          className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-surface p-1"
        />
        <Input
          value={draft ?? value}
          maxLength={7}
          spellCheck={false}
          onBlur={() => valid && setDraft(null)}
          onChange={(e) => {
            setDraft(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toUpperCase());
          }}
        />
      </span>
    </Field>
  );
}
