"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser } from "@/lib/db";
import { ensureCurrentProfile } from "@/lib/profiles";

type Result = { ok: true } | { ok: false; error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Asks for (or stops) an email when a timed drop is released. */
export async function setDropReminder(workId: string, on: boolean): Promise<Result> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to get a reminder." };
  if (!UUID.test(workId)) return { ok: false, error: "That drop wasn't found." };
  await ensureCurrentProfile();
  try {
    await asUser(userId, (sql) => [
      on
        ? sql`insert into drop_reminders (user_id, work_id) values (${userId}, ${workId}) on conflict do nothing`
        : sql`delete from drop_reminders where user_id = ${userId} and work_id = ${workId}`,
    ]);
  } catch {
    return { ok: false, error: "This drop has already been released." };
  }
  revalidatePath("/collector/drops");
  return { ok: true };
}
