import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { paperField } from "./editorial-styles";
export const fieldClass = cn(paperField, "min-h-12 px-4 py-3 font-medium");
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input data-slot="input" className={cn(fieldClass, className)} {...props} />
  );
}
