export type ShareResult = "shared" | "copied" | "failed";

/**
 * Opens the device share sheet when there is one, otherwise copies the link.
 * A dismissed share sheet counts as "shared" so callers don't show an error.
 */
export async function shareOrCopy({ title, path }: { title: string; path: string }): Promise<ShareResult> {
  const url = new URL(path, window.location.origin).toString();
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "shared";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
