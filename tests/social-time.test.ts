import { expect, it } from "vitest";
import { formatSocialTime } from "@/lib/social-time";

it.each([
  ["2026-12-31T18:29:59.999Z", "31 Dec 2026, 23:59"],
  ["2026-12-31T18:30:00.000Z", "1 Jan 2027, 00:00"],
  ["2026-12-31T20:45:00.000Z", "1 Jan 2027, 02:15"],
  ["2026-01-01T00:00:00+05:30", "1 Jan 2026, 00:00"],
  ["2026-12-31T07:45:00.000Z", "31 Dec 2026, 13:15"],
])(
  "formats the same India instant on server and browser without a zone suffix: %s",
  (value, expected) => {
    expect(formatSocialTime(value)).toBe(expected);
    expect(formatSocialTime(value)).not.toMatch(/UTC|IST|GMT/);
  },
);

it.each(["invalid", "2026-12-31T18:30:00", "invalidZ"])(
  "does not infer a machine-local timezone for malformed or unzoned values",
  (value) => {
    expect(formatSocialTime(value)).toBe("Time unavailable");
  },
);
