export const preferenceKey = "nerdo.theme";
export type Theme = "light" | "dark" | "system";

export function readTheme(value: unknown): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

// Static, parser-blocking and independent of hydration. System uses CSS alone.
export const initialTheme = `try{const t=localStorage.getItem("${preferenceKey}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;
