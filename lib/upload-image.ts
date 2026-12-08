"use client";

import { upload } from "@vercel/blob/client";
import { UPLOAD_URL, uploadPrefix, type UploadFolder } from "@/lib/uploads";

/** Uploads a JPEG to the person's own folder and returns its public URL. */
export async function uploadImage(blob: Blob, folder: UploadFolder, userId: string) {
  const result = await upload(`${uploadPrefix(folder, userId)}photo.jpg`, blob, {
    access: "public",
    handleUploadUrl: UPLOAD_URL,
    contentType: "image/jpeg",
  });
  return result.url;
}
