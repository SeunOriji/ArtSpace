"use client";

import { upload } from "@vercel/blob/client";
import { UPLOAD_URL, uploadPrefix, type UploadFolder } from "@/lib/uploads";

/** Give up after this long, so a blocked or stalled upload shows an error instead of loading forever. */
const UPLOAD_TIMEOUT_MS = 60_000;

/** Uploads a JPEG to the person's own folder and returns its public URL. */
export async function uploadImage(blob: Blob, folder: UploadFolder, userId: string) {
  const result = await upload(`${uploadPrefix(folder, userId)}photo.jpg`, blob, {
    access: "public",
    handleUploadUrl: UPLOAD_URL,
    contentType: "image/jpeg",
    abortSignal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
  });
  return result.url;
}
