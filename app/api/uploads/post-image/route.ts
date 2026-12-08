import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getProfileById } from "@/lib/profiles";
import { POST_IMAGE_MAX_BYTES, POST_IMAGE_TYPES, postImagePrefix } from "@/lib/post-images";

/**
 * Hands the browser a short-lived token to upload one post photo straight to
 * Blob storage. Only signed-in people with a profile get one, only for images,
 * and only into their own posts/<userId>/ folder.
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
        if (!(await getProfileById(userId))) throw new Error("Finish setting up your account first.");
        if (!pathname.startsWith(postImagePrefix(userId)) || pathname.includes("..")) {
          throw new Error("Photos can only go in your own folder.");
        }
        return {
          allowedContentTypes: POST_IMAGE_TYPES,
          maximumSizeInBytes: POST_IMAGE_MAX_BYTES,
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
