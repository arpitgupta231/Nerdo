import "server-only";
import { z } from "zod";
import {
  mbid,
  type MusicEdition,
  type MusicMedium,
} from "@/modules/music-contract";

const label = z.string().trim().min(1).max(2000);
const nullable = label.catch("").transform((value) => value || null);
const candidate = z.object({
  id: mbid,
  title: label,
  status: nullable,
  country: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable()
    .catch(null),
  date: z
    .string()
    .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/)
    .nullable()
    .catch(null),
});

export function representative(payload: unknown): MusicEdition | undefined {
  const group = z
    .object({ releases: z.array(z.unknown()).max(100) })
    .safeParse(payload);
  if (!group.success) return;
  const [selected] = group.data.releases
    .flatMap((row) => {
      const parsed = candidate.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    })
    .sort(
      (a, b) =>
        Number(b.status === "Official") - Number(a.status === "Official") ||
        (a.date ?? "9999-99-99").localeCompare(b.date ?? "9999-99-99") ||
        a.id.localeCompare(b.id),
    );
  if (selected) return { ...selected, media: [], tracklistUnavailable: false };
}

const duration = z
  .number()
  .int()
  .positive()
  .max(86400000)
  .nullable()
  .catch(null);
const track = z
  .object({
    number: z.string().trim().min(1).max(40),
    title: nullable,
    length: duration,
    recording: z.object({ title: nullable, length: duration }).nullish(),
  })
  .transform((t) => ({
    number: t.number,
    title: label.parse(t.title ?? t.recording?.title),
    durationMs: t.length ?? t.recording?.length ?? null,
  }));
export function mediaFor(payload: unknown, id: string): MusicMedium[] {
  const release = z
    .object({
      id: mbid,
      media: z
        .array(
          z.object({
            position: z.number().int().positive(),
            format: nullable,
            tracks: z.array(track).max(500).optional().default([]),
          }),
        )
        .max(100),
    })
    .parse(payload);
  if (
    release.id !== id ||
    release.media.reduce((n, m) => n + m.tracks.length, 0) > 2000
  )
    throw new Error("Unexpected release");
  return release.media
    .filter((m) => m.tracks.length)
    .sort((a, b) => a.position - b.position);
}
