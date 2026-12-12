import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getProfileById } from "@/lib/profiles";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, VIDEO_MAX_BYTES, VIDEO_TYPES, uploadPrefix, type UploadFolder } from "@/lib/uploads";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

const FOLDERS: UploadFolder[] = ["posts", "avatars", "covers", "works", "events"];

/**
 * Hands the browser a short-lived token to upload one photo (or an artist's video) straight to Blob
 * storage. Only signed-in people with a profile get one, only for images, and
 * only into one of their own folders (posts/, avatars/, covers/, works/<userId>/).
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const { userId } = await auth();
        if (!userId) throw new Error("Sign in to upload photos.");
        if (!(await allow(userId, "upload"))) throw new Error(SLOW_DOWN);
        if (!(await getProfileById(userId))) throw new Error("Finish setting up your account first.");
        const inOwnFolder = FOLDERS.some((f) => pathname.startsWith(uploadPrefix(f, userId)));
        if (!inOwnFolder || pathname.includes("..")) throw new Error("Photos can only go in your own folder.");
        // Artists' Proof-of-Craft videos go in works/<userId>/videos/; everything else is a photo.
        const isVideo = pathname.startsWith(`${uploadPrefix("works", userId)}videos/`);
        if (isVideo && (await getProfileById(userId))?.role !== "artist") throw new Error("Only artists upload videos.");
        return {
          allowedContentTypes: isVideo ? VIDEO_TYPES : IMAGE_TYPES,
          maximumSizeInBytes: isVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 10 * 60 * 1000,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
