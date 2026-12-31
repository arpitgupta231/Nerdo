// Social timestamps are stored and transported as an absolute instant. The
// display deliberately uses the same India timezone on the server and client.
const socialTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Kolkata",
});

export function formatSocialTime(value: string) {
  // Never interpret an unzoned string using a browser- or server-local zone.
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return "Time unavailable";
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return "Time unavailable";
  const parts = Object.fromEntries(
    socialTime.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute}`;
}
