// Use only from a deliberate, disclosed social action. Page visits and
// catalogue searches must never enroll someone in the member directory.
export async function enableFeedParticipation(): Promise<boolean> {
  const response = await fetch("/api/v1/feed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "join" }),
  });
  if (!response.ok) return false;
  const result: { data?: { ok?: boolean } } = await response.json();
  return result.data?.ok === true;
}
