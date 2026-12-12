"use server";

import { auth } from "@clerk/nextjs/server";
import { fileCounterNotice } from "@/lib/counter-notice";
import { allow, SLOW_DOWN } from "@/lib/rate-limit";

export type CounterState = { ok: boolean; error?: string; restoreAfter?: string | null };

/** A person sends a counter-notice about a copyright takedown against them (Terms 12.8). */
export async function submitCounterNotice(_prev: CounterState, form: FormData): Promise<CounterState> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sign in to send a counter-notice." };
  if (!(await allow(userId, "appeal"))) return { ok: false, error: SLOW_DOWN };
  const text = (k: string) => String(form.get(k) ?? "");
  return fileCounterNotice(userId, {
    reportId: text("reportId"),
    fullName: text("fullName"),
    address: text("address"),
    email: text("email"),
    statement: text("statement"),
    agree: form.get("agree") === "on",
  });
}
