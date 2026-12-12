import { sendQueued } from "@/lib/email";
import { queueDueReminders } from "@/lib/notify";
import { pruneRateHits } from "@/lib/rate-limit";

/**
 * Runs every 15 minutes (see `schedules` in vercel.json): queues reminders that have come due,
 * then sends every email still waiting, including ones whose first try failed.
 *
 * Only Vercel's scheduler should call it. When `CRON_SECRET` is set, it must match; in production it must be set.
 * Also clears out old rate-limit records.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  // In production the secret is required, so a missing setting locks the route rather than opening it.
  if (secret ? request.headers.get("authorization") !== `Bearer ${secret}` : process.env.VERCEL_ENV === "production") {
    return new Response("Unauthorized", { status: 401 });
  }
  const reminders = await queueDueReminders();
  const result = await sendQueued();
  await pruneRateHits().catch(() => {});
  return Response.json({ reminders, ...result });
}
