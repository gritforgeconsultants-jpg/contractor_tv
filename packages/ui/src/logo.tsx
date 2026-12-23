import { cn } from "./cn";

/** A television whose antenna is a gable roof. The play triangle is the front door. */
export function LogoMark({
  className,
  screen = "#1f5eff",
  frame = "currentColor",
}: {
  className?: string;
  screen?: string;
  frame?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <path
        d="M4.5 12.2 16 3.6l11.5 8.6"
        fill="none"
        stroke={frame}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="3" y="13.5" width="26" height="15.5" rx="3.2" fill={screen} />
      <path
        d="M13.2 17.3v7.9a.6.6 0 0 0 .92.5l6.1-3.95a.6.6 0 0 0 0-1l-6.1-3.95a.6.6 0 0 0-.92.5Z"
        fill="#fff"
      />
    </svg>
  );
}

export function Logo({ className, tone = "light" }: { className?: string; tone?: "light" | "navy" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5",
        tone === "navy" ? "text-white" : "text-navy-950",
        className,
      )}
    >
      <LogoMark />
      <span className="font-display text-[1.0625rem] font-bold tracking-[-0.01em] [font-stretch:118%]">
        Contractor<span className={tone === "navy" ? "text-[#8fb0ff]" : "text-brand"}>TV</span>
      </span>
    </span>
  );
}
