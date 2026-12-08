/** Post photos live in the public Blob store under posts/<userId>/. */

export const POST_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const POST_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

export function postImagePrefix(userId: string) {
  return `posts/${userId}/`;
}

/** Host of ArtSpace's public store, read from its token (vercel_blob_rw_<storeId>_<secret>). Server only. */
function publicStoreHost() {
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3];
  return storeId ? `${storeId.toLowerCase()}.public.blob.vercel-storage.com` : null;
}

/** True only for an image in ArtSpace's public store, in this person's own folder. Server only. */
export function isAllowedPostImage(url: string, userId: string) {
  try {
    const u = new URL(url);
    const host = publicStoreHost();
    return (
      u.protocol === "https:" &&
      host !== null &&
      u.hostname === host &&
      u.pathname.startsWith(`/${postImagePrefix(userId)}`) &&
      !u.search
    );
  } catch {
    return false;
  }
}
