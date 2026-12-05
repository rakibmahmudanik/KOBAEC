/**
 * Validates that an image URL is safe to pass to next/image on public pages.
 * Private /api/files/ paths and unconfigured external origins are excluded.
 */
export function isPublicImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  if (url.startsWith("/api/files")) return false;
  if (url.startsWith("/")) return true;

  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname.endsWith(".r2.cloudflarestorage.com") ||
        parsed.hostname.endsWith(".amazonaws.com"))
    );
  } catch {
    return false;
  }
}
