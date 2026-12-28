import { cn } from "@/lib/utils";

export const quiet =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground hover:underline underline-offset-4 disabled:opacity-50 disabled:pointer-events-none";
export const quietInk = cn(quiet, "text-foreground");
export const quietDanger = cn(quiet, "text-destructive hover:text-destructive");
export const accent =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-extrabold text-primary-foreground transition-colors hover:bg-[#ff865c] disabled:opacity-50 disabled:pointer-events-none";
export const danger = cn(accent, "bg-[#a42613] text-white hover:bg-[#8c1f0f]");
export const paperField =
  "block min-h-11 min-w-0 w-full rounded-lg border border-foreground/60 bg-surface/90 px-3 py-2 placeholder:text-muted-foreground focus:border-foreground";
