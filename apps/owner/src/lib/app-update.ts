/**
 * Update detection for the full-screen "Update Laundry PH" page.
 * The build id is baked in at build time (NEXT_PUBLIC_BUILD_ID, see next.config.ts) and written into
 * every page as <meta name="laundry-build-id">. A fresh no-store fetch of "/" gives the deployed id.
 * Pure helpers so they can be unit tested.
 */

export const BUILD_META_NAME = "laundry-build-id";
export const DISMISS_KEY = "laundry.update.skip";
export const CHECK_INTERVAL_MS = 3 * 60 * 1000;
export const MIN_CHECK_GAP_MS = 10 * 1000;

const META_RE = /<meta\b[^>]*\bname=["']laundry-build-id["'][^>]*>/i;
const CONTENT_RE = /\bcontent=["']([^"']*)["']/i;

/** Build id from a fetched HTML document, or null. */
export function buildIdFromHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const tag = META_RE.exec(html);
  if (!tag) return null;
  const c = CONTENT_RE.exec(tag[0]);
  const id = c?.[1]?.trim();
  return id ? id : null;
}

/** Build id of the page that is running, from its own meta tag (falls back to the inlined id). */
export function runningBuildId(
  doc: { querySelector: (s: string) => { getAttribute: (n: string) => string | null } | null } | undefined,
  fallback?: string | null,
): string | null {
  const fromMeta = doc?.querySelector(`meta[name="${BUILD_META_NAME}"]`)?.getAttribute("content")?.trim();
  const id = fromMeta || fallback?.trim() || "";
  return id && id !== "dev" ? id : null;
}

/** True when the deployed build differs from the running one and Skip wasn't chosen for that deployed build. */
export function shouldPromptUpdate(running: string | null, deployed: string | null, dismissed: string | null): boolean {
  if (!running || !deployed || running === "dev" || deployed === "dev") return false;
  if (running === deployed) return false;
  return dismissed !== deployed;
}
