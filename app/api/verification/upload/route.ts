import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { put } from "@vercel/blob";
import { getProfileById } from "@/lib/profiles";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

/** Kept under the 4.5MB request limit on Vercel; the browser shrinks photos before sending. */
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<"identity" | "studio", Record<string, string>> = {
  identity: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" },
  studio: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
};

/**
 * Stores an artist's verification document in the private Blob store, where only ArtSpace staff
 * can open it. Returns the file's path for the verification request.
 */
export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if ((await getProfileById(userId))?.role !== "artist")
    return NextResponse.json({ error: "Only artists can be verified." }, { status: 403 });
  if (!(await allow(userId, "verification"))) return NextResponse.json({ error: SLOW_DOWN }, { status: 429 });
  const storeId = process.env.PRIVATE_STORE_ID;
  if (!storeId) return NextResponse.json({ error: "Document uploads aren't set up on this server." }, { status: 503 });

  const form = await request.formData().catch(() => null);
  const item = form?.get("item");
  const file = form?.get("file");
  if ((item !== "identity" && item !== "studio") || !(file instanceof File))
    return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  const ext = TYPES[item][file.type];
  if (!ext) return NextResponse.json({ error: "That file type isn't accepted." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That file is too large. Use one under 4MB." }, { status: 400 });

  const pathname = `verification/${userId}/${item}-${randomBytes(8).toString("hex")}.${ext}`;
  try {
    // Passing the store id makes the SDK sign in with the deployment's OIDC token instead of the public store's token.
    await put(pathname, file, { access: "private", storeId, contentType: file.type });
  } catch {
    return NextResponse.json({ error: "Couldn't store the file. Try again." }, { status: 502 });
  }
  return NextResponse.json({ pathname });
}
