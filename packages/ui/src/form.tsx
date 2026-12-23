"use client";
import { CheckIcon, ChevronDown, CircleAlert } from "lucide-react";
import {
  Checkbox as CheckboxPrimitive,
  RadioGroup as RadioPrimitive,
  Slider as SliderPrimitive,
  Switch as SwitchPrimitive,
} from "radix-ui";
import { createContext, useContext, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

interface FieldState {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
}
const FieldContext = createContext<FieldState | null>(null);

/** Props that wire a control to the surrounding Field's label, hint and error. */
function useFieldProps(own: { id?: string; "aria-describedby"?: string }) {
  const f = useContext(FieldContext);
  if (!f) return own;
  return {
    id: own.id ?? f.id,
    "aria-describedby": [own["aria-describedby"], f.describedBy].filter(Boolean).join(" ") || undefined,
    "aria-invalid": f.invalid || undefined,
    "aria-required": f.required || undefined,
  };
}

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
  /** For radio groups, chip lists and other multi-control inputs: renders a fieldset and legend. */
  group?: boolean;
  className?: string;
  children: ReactNode;
}
export function Field({
  label,
  hint,
  error,
  required = false,
  optional,
  group,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
  const labelContent = (
    <>
      {label}
      {optional && <span className="ml-1.5 font-normal text-ink-3">Optional</span>}
    </>
  );
  const labelClass = "text-sm font-semibold text-ink";
  const body = (
    <>
      {children}
      {hint && (
        <p id={hintId} className="text-[0.8125rem] text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-[0.8125rem] font-medium text-critical"
        >
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </>
  );
  if (group)
    return (
      <fieldset
        className={cn("min-w-0", className)}
        aria-describedby={describedBy}
        data-invalid={error ? true : undefined}
      >
        <legend className={cn(labelClass, "mb-1.5")}>{labelContent}</legend>
        <div className="space-y-1.5">{body}</div>
      </fieldset>
    );
  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error), required }}>
      <div className={cn("min-w-0 space-y-1.5", className)}>
        <label htmlFor={id} className={cn(labelClass, "block")}>
          {labelContent}
        </label>
        {body}
      </div>
    </FieldContext.Provider>
  );
}

const control =
  "w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink shadow-panel transition-colors placeholder:text-ink-3 hover:border-ink-3 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-3 aria-invalid:border-critical";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} {...useFieldProps(props)} className={cn(control, "h-10", className)} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      {...useFieldProps(props)}
      className={cn(control, "min-h-20 py-2 leading-relaxed", className)}
    />
  );
}

/** A native select: best keyboard, touch and screen reader behavior for free. */
export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <span className={cn("relative block", className)}>
      <select {...props} {...useFieldProps(props)} className={cn(control, "h-10 appearance-none pr-9")}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3"
        aria-hidden="true"
      />
    </span>
  );
}

interface MoneyInputProps extends Omit<ComponentProps<"input">, "value" | "onChange" | "type"> {
  /** Integer cents. */
  value: number | null;
  onChange: (cents: number | null) => void;
}
/** Whole-dollar input that reads and writes integer cents. */
export function MoneyInput({ value, onChange, className, ...props }: MoneyInputProps) {
  return (
    <span className={cn("relative block", className)}>
      <span
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-3"
        aria-hidden="true"
      >
        $
      </span>
      <Input
        {...props}
        inputMode="numeric"
        value={value === null ? "" : Math.round(value / 100).toLocaleString("en-US")}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
          onChange(digits ? Number(digits) * 100 : null);
        }}
        className="pl-7"
      />
    </span>
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      {...props}
      {...useFieldProps(props)}
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-[5px] border border-line-strong bg-surface text-white hover:border-ink-3 disabled:opacity-50 aria-invalid:border-critical data-[state=checked]:border-brand data-[state=checked]:bg-brand",
        className,
      )}
    >
      <CheckboxPrimitive.Indicator>
        <CheckIcon className="size-3.5" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

interface CheckFieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}
export function CheckField({
  label,
  hint,
  error,
  checked,
  disabled,
  onCheckedChange,
  className,
}: CheckFieldProps) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex gap-3", className)}>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
      />
      <div className="min-w-0 text-sm">
        <label htmlFor={id} className={cn("font-medium text-ink", disabled && "text-ink-3")}>
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="mt-0.5 text-[0.8125rem] text-ink-3">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-1 text-[0.8125rem] font-medium text-critical">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      {...props}
      {...useFieldProps(props)}
      className={cn(
        "inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-line-strong p-0.5 transition-colors disabled:opacity-50 data-[state=checked]:bg-brand",
        className,
      )}
    >
      <SwitchPrimitive.Thumb className="size-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}

export function Slider({
  className,
  label,
  ...props
}: ComponentProps<typeof SliderPrimitive.Root> & { label: string }) {
  return (
    <SliderPrimitive.Root
      {...props}
      className={cn("relative flex h-6 w-full touch-none items-center select-none", className)}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow rounded-full bg-line">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-brand" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={label}
        className="block size-5 rounded-full border-2 border-brand bg-white shadow-panel"
      />
    </SliderPrimitive.Root>
  );
}

interface ChoiceCardsProps<T extends string> {
  value: T | null;
  onChange: (value: T) => void;
  label: string;
  options: {
    value: T;
    title: string;
    description?: string;
    icon?: ReactNode;
    disabled?: boolean;
    note?: string;
  }[];
  className?: string;
}
/** Radio group drawn as selectable panels. */
export function ChoiceCards<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: ChoiceCardsProps<T>) {
  return (
    <RadioPrimitive.Root
      value={value ?? ""}
      onValueChange={(v) => onChange(v as T)}
      aria-label={label}
      className={cn("grid gap-3 sm:grid-cols-2", className)}
    >
      {options.map((o) => (
        <RadioPrimitive.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className="group flex gap-3 rounded-lg border border-line bg-surface p-4 text-left shadow-panel transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:bg-subtle data-[state=checked]:border-brand data-[state=checked]:bg-brand-soft data-[state=checked]:ring-1 data-[state=checked]:ring-brand"
        >
          {o.icon && (
            <span className="mt-0.5 text-ink-3 group-data-[state=checked]:text-brand [&_svg]:size-5">
              {o.icon}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">{o.title}</span>
            {o.description && (
              <span className="mt-0.5 block text-[0.8125rem] text-ink-2">{o.description}</span>
            )}
            {o.note && (
              <span className="mt-1.5 block text-[0.8125rem] font-medium text-caution">{o.note}</span>
            )}
          </span>
          <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-line-strong bg-white group-data-[state=checked]:border-brand">
            <RadioPrimitive.Indicator className="size-2 rounded-full bg-brand" />
          </span>
        </RadioPrimitive.Item>
      ))}
    </RadioPrimitive.Root>
  );
}

interface ChipsProps<T extends string> {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
}
/** Multi-select toggles. Place inside <Field group>. */
export function Chips<T extends string>({ options, value, onChange }: ChipsProps<T>) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[0.8125rem] font-medium transition-colors",
              on
                ? "border-brand bg-brand-soft text-brand-hover"
                : "border-line-strong bg-surface text-ink-2 hover:bg-subtle",
            )}
          >
            {on && <CheckIcon className="size-3.5" aria-hidden="true" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
