"use server";

import { auth } from "@clerk/nextjs/server";
import { fileAppeal } from "@/lib/appeals";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

/** A person appeals a decision about their own account (Terms 13.8). */
export async function submitAppeal(reportId: string, message: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to appeal." };
  if (!(await allow(userId, "appeal"))) return { ok: false, error: SLOW_DOWN };
  return fileAppeal(userId, reportId, message);
}
