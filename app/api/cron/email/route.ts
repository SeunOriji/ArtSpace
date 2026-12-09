import { sendQueued } from "@/lib/email";
import { queueDueReminders } from "@/lib/notify";

/**
 * Runs every 15 minutes (see `schedules` in vercel.json): queues reminders that have come due,
 * then sends every email still waiting, including ones whose first try failed.
 *
 * Only Vercel's scheduler should call it. When `CRON_SECRET` is set, it must match.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const reminders = await queueDueReminders();
  const result = await sendQueued();
  return Response.json({ reminders, ...result });
}
