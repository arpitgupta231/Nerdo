"use client";

import { Check, Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { preferenceKey, readTheme, type Theme } from "@/lib/theme";

const choices = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "System", Monitor],
] as const;

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(preferenceKey);
    else localStorage.setItem(preferenceKey, theme);
  } catch {
    // The current page can still change appearance when storage is unavailable.
  }
}

export function ThemeMenu() {
  const [selected, setSelected] = useState<Theme>("system");
  return (
    <DropdownMenu.Root
      onOpenChange={(open) => {
        if (open)
          setSelected(readTheme(document.documentElement.dataset.theme));
      }}
    >
      <DropdownMenu.Trigger
        type="button"
        aria-label="Appearance"
        title="Appearance"
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-foreground/25 hover:bg-foreground/10 data-[state=open]:bg-foreground/10"
      >
        <SunMoon size={20} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          aria-label="Appearance"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-48 max-w-[var(--radix-dropdown-menu-content-available-width)] overflow-y-auto overscroll-contain rounded-xl border border-foreground/20 bg-surface p-1.5 text-foreground shadow-lg"
        >
          <DropdownMenu.Label className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Appearance
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={selected}
            onValueChange={(value) => {
              const next = readTheme(value);
              setSelected(next);
              apply(next);
            }}
          >
            {choices.map(([mode, title, Icon]) => (
              <DropdownMenu.RadioItem
                key={mode}
                value={mode}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-bold outline-none data-[highlighted]:bg-foreground/10 data-[highlighted]:underline data-[highlighted]:underline-offset-4 data-[state=checked]:bg-primary/15"
              >
                <Icon aria-hidden size={17} className="shrink-0" />
                {title}
                <DropdownMenu.ItemIndicator className="ml-auto shrink-0">
                  <Check size={17} aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
