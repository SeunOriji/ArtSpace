"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { asUser } from "@/lib/db";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

export type MatureResult = { ok: true } | { ok: false; error: string };

/** Whether this person has confirmed they're 18+ and chosen to see Mature Content (Terms 5.3). */
export async function getMatureChoice(): Promise<boolean> {
  const { userId } = await auth();
  if (!userId) return false;
  const [rows] = await asUser(userId, (sql) => [sql`select 1 from adult_confirmations where user_id = ${userId}`]);
  return rows.length > 0;
}

/** Turns Mature Content on (the person says they're 18 or older) or off. */
export async function setMatureChoice(show: boolean): Promise<MatureResult> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in first." };
  if (!(await allow(userId, "mature"))) return { ok: false, error: SLOW_DOWN };
  await asUser(userId, (sql) => [
    show
      ? sql`insert into adult_confirmations (user_id) values (${userId}) on conflict do nothing`
      : sql`delete from adult_confirmations where user_id = ${userId}`,
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
}
