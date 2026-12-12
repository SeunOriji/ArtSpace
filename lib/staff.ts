import "server-only";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { staffRole, type StaffRole } from "@/lib/staff-role";

export { staffRole, isStaff, type StaffRole } from "@/lib/staff-role";

/** The signed-in staff member, or null for everyone else. */
export async function currentStaff(): Promise<{ id: string; role: StaffRole } | null> {
  const { userId } = await auth();
  const role = await staffRole(userId);
  return userId && role ? { id: userId, role } : null;
}

/** The signed-in staff member's id, or null for everyone else. */
export async function currentStaffId(): Promise<string | null> {
  return (await currentStaff())?.id ?? null;
}

/** The signed-in owner's id, or null. Only owners manage who else is staff. */
export async function currentOwnerId(): Promise<string | null> {
  const staff = await currentStaff();
  return staff?.role === "owner" ? staff.id : null;
}

/** What's waiting for staff, for the badges in the staff menu. */
export async function getStaffCounts() {
  const [row] = (await db()`
    select (select count(*) from reports where status = 'open') as reports,
           (select count(*) from reports where status = 'open' and due_at < now()) as overdue,
           (select count(*) from verification_requests where status = 'in_review') as verification,
           (select count(*) from appeals where status = 'open') as appeals`) as Record<string, unknown>[];
  return { reports: Number(row.reports), overdue: Number(row.overdue), verification: Number(row.verification), appeals: Number(row.appeals) };
}
