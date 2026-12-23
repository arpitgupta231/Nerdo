"use client";
import { Avatar, Dialog, DropdownMenu, Separator } from "radix-ui";
import { Ellipsis, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const quiet =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground hover:underline underline-offset-4 disabled:opacity-50";
export const accent =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-extrabold text-foreground hover:bg-[#ff865c] disabled:opacity-50";
export const paperField =
  "block min-h-11 min-w-0 w-full rounded-lg border border-foreground/30 bg-white/70 px-3 py-2 placeholder:text-muted-foreground focus:border-foreground";
export function Rule() {
  return <Separator.Root decorative className="h-px bg-foreground/20" />;
}
const colors = ["#ffc749", "#a5cdbc", "#ff9f79", "#c4b5e8", "#92c8da"];
export function Monogram({
  handle,
  small = false,
}: {
  handle: string;
  small?: boolean;
}) {
  const seed = Array.from(handle).reduce(
    (a, c) => (a * 31 + c.charCodeAt(0)) | 0,
    0,
  );
  return (
    <Avatar.Root
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-display font-bold uppercase",
        small ? "size-8 text-base" : "size-10 text-xl",
      )}
      style={{ backgroundColor: colors[Math.abs(seed) % colors.length] }}
    >
      <Avatar.Fallback>{handle[0]}</Avatar.Fallback>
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
        className="inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-black/5 data-[state=open]:bg-black/5"
      >
        <Ellipsis size={20} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          collisionPadding={14}
          className="z-40 min-w-44 rounded-xl border border-black/15 bg-white p-1.5 shadow-lg"
        >
          {items.map((i) => (
            <DropdownMenu.Item
              key={i.name}
              onSelect={i.choose}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-bold outline-none data-highlighted:bg-orange-100",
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
  children,
  close,
  returnFocus,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  returnFocus: () => void;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocus();
          }}
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-1/2 space-y-4 overflow-y-auto rounded-2xl bg-background p-5 shadow-xl sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="text-3xl">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-black/5"
            >
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
