"use client";
import { useRef } from "react";
import { Avatar, Dialog, DropdownMenu, Separator } from "radix-ui";
import { Ellipsis, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export {
  quiet,
  quietInk,
  quietDanger,
  accent,
  danger,
  paperField,
} from "./editorial-styles";

export function Rule({ className }: { className?: string }) {
  return (
    <Separator.Root
      decorative
      className={cn("h-px bg-foreground/20", className)}
    />
  );
}
const colors = ["#ffc749", "#a5cdbc", "#ff9f79", "#c4b5e8", "#92c8da"];
export function Monogram({
  handle,
  small = false,
  className,
}: {
  handle: string;
  small?: boolean;
  className?: string;
}) {
  const clean = handle.trim();
  const seed = Array.from(clean).reduce(
    (a, c) => (a * 31 + c.charCodeAt(0)) | 0,
    0,
  );
  const initial = Array.from(clean)[0]?.toUpperCase() ?? "?";
  return (
    <Avatar.Root
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full text-ink font-display font-bold uppercase",
        small ? "size-8 text-base" : "size-10 text-xl",
        className,
      )}
      style={{ backgroundColor: colors[Math.abs(seed) % colors.length] }}
    >
      <Avatar.Fallback>{initial}</Avatar.Fallback>
    </Avatar.Root>
  );
}
export function Options({
  label,
  items,
}: {
  label: string;
  items: { name: string; choose: () => void; danger?: boolean }[];
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={label}
        className="inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground data-[state=open]:bg-foreground/10 data-[state=open]:text-foreground"
      >
        <Ellipsis size={20} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          collisionPadding={14}
          className="z-50 min-w-44 rounded-xl border border-foreground/20 bg-surface p-1.5 shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-100"
        >
          {items.map((i) => (
            <DropdownMenu.Item
              key={i.name}
              onSelect={i.choose}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-bold outline-none data-highlighted:bg-primary/25 data-highlighted:underline data-highlighted:underline-offset-4",
                i.danger && "text-destructive",
              )}
            >
              {i.name}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
export function Sheet({
  title,
  description,
  children,
  close,
  returnFocus,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  close: () => void;
  returnFocus: () => void;
}) {
  const content = useRef<HTMLDivElement>(null);
  function dismissSuggestions(event: Event) {
    const suggestions = content.current?.querySelector<HTMLElement>(
      "[data-tag-results]:popover-open",
    );
    if (suggestions) {
      event.preventDefault();
      suggestions.hidePopover();
    }
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 motion-safe:animate-in motion-safe:fade-in" />
        <Dialog.Content
          ref={content}
          onEscapeKeyDown={dismissSuggestions}
          onPointerDownOutside={dismissSuggestions}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocus();
          }}
          {...(!description ? { "aria-describedby": undefined } : {})}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg sm:w-[calc(100%-2rem)] -translate-1/2 space-y-4 overscroll-contain overflow-y-auto motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-150 rounded-2xl border border-foreground/15 bg-background p-4 shadow-xl sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="min-w-0 text-2xl wrap-anywhere sm:text-3xl">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/10"
            >
              <X size={20} />
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description className="text-sm leading-relaxed text-foreground/90">
              {description}
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
