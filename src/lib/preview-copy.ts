/** Bookkeeping for copying link and book previews into Storage: when to retry, and where to find a fresh URL. */

const RETRY_KEY = "dock:preview-copy-retry";
const RETRY_MS = 24 * 60 * 60 * 1000;

function readRetries(): Record<string, number> {
  try {
    return (JSON.parse(localStorage.getItem(RETRY_KEY) ?? "{}") ?? {}) as Record<string, number>;
  } catch {
    return {};
  }
}

/** False for a day after a failed attempt, so dead previews aren't fetched on every visit. */
export function previewCopyDue(itemId: string): boolean {
  return (readRetries()[itemId] ?? 0) <= Date.now();
}

export function postponePreviewCopy(itemId: string): void {
  const now = Date.now();
  const kept = Object.entries(readRetries()).filter(([, due]) => due > now);
  try {
    localStorage.setItem(RETRY_KEY, JSON.stringify({ ...Object.fromEntries(kept), [itemId]: now + RETRY_MS }));
  } catch {
    // Storage full or blocked: it is retried on the next visit
  }
}

/** Asks the page itself for its current preview image. */
export async function fetchFreshPreview(pageUrl: string): Promise<string | null> {
  const res = await fetch("/api/unfurl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: pageUrl }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const meta = (await res.json().catch(() => null)) as { previewImage?: string | null } | null;
  return meta?.previewImage ?? null;
}
