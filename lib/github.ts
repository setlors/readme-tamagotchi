export async function latestPushAt(
  username: string,
  token?: string,
): Promise<number | null> {
  const res = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "setlors-tamagotchi",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    },
  );
  if (!res.ok) return null;

  const events = (await res.json()) as Array<{
    type?: string;
    created_at?: string;
  }>;
  let latest: number | null = null;
  for (const e of events) {
    if (e.type !== "PushEvent" || !e.created_at) continue;
    const t = Date.parse(e.created_at);
    if (Number.isFinite(t) && (latest === null || t > latest)) latest = t;
  }
  return latest;
}
