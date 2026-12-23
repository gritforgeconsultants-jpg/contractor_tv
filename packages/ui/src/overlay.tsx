"use client";
import { X } from "lucide-react";
import { Dialog as D, DropdownMenu as M, Tooltip as T } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

interface OverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}
const scrim = "fixed inset-0 z-50 animate-in-fade bg-navy-950/45";
const closeButton =
  "grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-subtle hover:text-ink";

function Header({ title, description }: Pick<OverlayProps, "title" | "description">) {
  return (
    <div className="flex items-start gap-4 border-b border-line px-5 py-4">
      <div className="min-w-0 flex-1">
        <D.Title className="font-display text-base font-semibold">{title}</D.Title>
        {description && <D.Description className="mt-1 text-sm text-ink-2">{description}</D.Description>}
      </div>
      <D.Close className={closeButton} aria-label="Close">
        <X className="size-4" />
      </D.Close>
    </div>
  );
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: OverlayProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={scrim} />
        <D.Content
          {...(!description && { "aria-describedby": undefined })}
          className={cn(
            "fixed inset-x-4 top-1/2 z-50 mx-auto flex max-h-[88dvh] max-w-lg -translate-y-1/2 animate-in-fade flex-col rounded-xl bg-surface shadow-raised",
            className,
          )}
        >
          <Header title={title} description={description} />
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>}
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  side = "right",
}: OverlayProps & { side?: "left" | "right" }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={scrim} />
        <D.Content
          {...(!description && { "aria-describedby": undefined })}
          className={cn(
            "fixed inset-y-0 z-50 flex w-full flex-col bg-surface shadow-raised",
            side === "right" ? "right-0 max-w-xl animate-in-right" : "left-0 max-w-72 animate-in-left",
            className,
          )}
        >
          <Header title={title} description={description} />
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export const TooltipProvider = T.Provider;
/** For supplementary detail only. The trigger must be focusable and make sense without it. */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-[60] max-w-72 animate-in-fade rounded-lg bg-navy-950 px-3 py-2 text-[0.8125rem] leading-snug text-white shadow-raised"
        >
          {content}
          <T.Arrow className="fill-navy-950" />
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

export function Menu({
  trigger,
  children,
  align = "end",
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
}) {
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content
          align={align}
          sideOffset={6}
          className="z-50 min-w-48 animate-in-fade rounded-lg border border-line bg-surface p-1 shadow-raised"
        >
          {children}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
export function MenuItem({
  className,
  danger,
  ...props
}: ComponentProps<typeof M.Item> & { danger?: boolean }) {
  return (
    <M.Item
      {...props}
      className={cn(
        "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:text-ink-3 data-[highlighted]:bg-subtle [&_svg]:size-4 [&_svg]:text-ink-3",
        danger && "text-critical [&_svg]:text-critical",
        className,
      )}
    />
  );
}
export const MenuSeparator = () => <M.Separator className="my-1 h-px bg-line" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => (
  <M.Label className="px-2.5 py-1.5 text-[0.8125rem] text-ink-3">{children}</M.Label>
);
