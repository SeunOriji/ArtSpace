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

/** Uploads an artist's Proof-of-Craft video in parts, reporting progress from 0 to 100. */
export async function uploadVideo(file: File, userId: string, onProgress?: (percent: number) => void) {
  const ext = file.type === "video/quicktime" ? "mov" : "mp4";
  const result = await upload(`${uploadPrefix("works", userId)}videos/craft.${ext}`, file, {
    access: "public",
    handleUploadUrl: UPLOAD_URL,
    contentType: file.type,
    multipart: true,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
    abortSignal: AbortSignal.timeout(15 * 60_000),
  });
  return result.url;
}
