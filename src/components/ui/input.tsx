import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
export const fieldClass =
  "block w-full rounded-xl border-2 border-foreground bg-surface px-4 py-3 font-medium placeholder:text-muted-foreground";
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input data-slot="input" className={cn(fieldClass, className)} {...props} />
  );
}
