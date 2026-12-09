/** Photos people upload live in the public Blob store, in a folder of their own per kind. */

export type UploadFolder = "posts" | "avatars" | "covers" | "works" | "events";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const UPLOAD_URL = "/api/uploads/image";

/** Proof-of-Craft videos, stored with a work's photos under works/<userId>/videos/. */
export const VIDEO_TYPES = ["video/mp4", "video/quicktime"];
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;

export function uploadPrefix(folder: UploadFolder, userId: string) {
  return `${folder}/${userId}/`;
}

/** Host of ArtSpace's public store, read from its token (vercel_blob_rw_<storeId>_<secret>). Server only. */
function publicStoreHost() {
  const storeId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3];
  return storeId ? `${storeId.toLowerCase()}.public.blob.vercel-storage.com` : null;
}

/** True only for an image in ArtSpace's public store, in this person's own folder. Server only. */
export function isOwnUpload(url: string, folder: UploadFolder, userId: string) {
  try {
    const u = new URL(url);
    const host = publicStoreHost();
    return (
      u.protocol === "https:" &&
      host !== null &&
      u.hostname === host &&
      u.pathname.startsWith(`/${uploadPrefix(folder, userId)}`) &&
      !u.search
    );
  } catch {
    return false;
  }
}
