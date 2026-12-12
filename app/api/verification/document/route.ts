import { get } from "@vercel/blob";
import { db } from "@/lib/db";
import { currentStaffId } from "@/lib/staff";

/**
 * Streams an artist's verification document from the private Blob store, to staff only.
 * `?user=<artist id>&item=identity|studio`. The path comes from the database, never the URL.
 * Each opening is written to document_access_log.
 */
export async function GET(request: Request) {
  const staffId = await currentStaffId();
  if (!staffId) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const user = url.searchParams.get("user") ?? "";
  const item = url.searchParams.get("item");
  if (item !== "identity" && item !== "studio") return new Response("Not found", { status: 404 });

  const [row] = (await db()`select identity_path, studio_path from verification_requests where user_id = ${user}`) as Record<
    string,
    string
  >[];
  const pathname = row?.[item === "identity" ? "identity_path" : "studio_path"];
  const storeId = process.env.PRIVATE_STORE_ID;
  if (!pathname || !storeId) return new Response("Not found", { status: 404 });

  // Record who opened which document, before handing it over. No record, no document.
  try {
    await db()`insert into document_access_log (staff_id, artist_id, item) values (${staffId}, ${user}, ${item})`;
  } catch {
    return new Response("Couldn't open the document. Try again.", { status: 503 });
  }

  const file = await get(pathname, { access: "private", storeId, useCache: false }).catch(() => null);
  if (!file || file.statusCode !== 200) return new Response("Not found", { status: 404 });
  return new Response(file.stream, {
    headers: {
      "Content-Type": file.blob.contentType,
      // Identity documents: never cached anywhere, and shown inline rather than downloaded.
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
