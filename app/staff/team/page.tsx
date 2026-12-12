import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentOwnerId } from "@/lib/staff";
import { TeamManager, type TeamMember } from "@/components/staff/team-manager";

export const metadata: Metadata = { title: "Team" };

type Row = Record<string, unknown>;

export default async function StaffTeamPage() {
  // Only owners manage who else is staff. Moderators get the same 404 as everyone else.
  if (!(await currentOwnerId())) notFound();

  const ownerIds = (process.env.STAFF_USER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const [owners, moderators, log] = await Promise.all([
    db()`select user_id, username, coalesce(nullif(display_name, ''), username) as name from profiles
         where user_id = any(${ownerIds}::text[]) or role = 'admin'` as Promise<Row[]>,
    db()`select s.user_id, s.created_at, p.username, coalesce(nullif(p.display_name, ''), p.username) as name
         from staff s join profiles p on p.user_id = s.user_id order by s.created_at` as Promise<Row[]>,
    db()`select l.action, l.at, a.username as actor, t.username as target
         from staff_log l left join profiles a on a.user_id = l.actor_id left join profiles t on t.user_id = l.target_id
         order by l.at desc limit 20` as Promise<Row[]>,
  ]);

  const members: TeamMember[] = [
    ...owners.map((r) => ({ userId: r.user_id as string, username: r.username as string, name: r.name as string, role: "owner" as const, since: null })),
    ...moderators.map((r) => ({
      userId: r.user_id as string,
      username: r.username as string,
      name: r.name as string,
      role: "moderator" as const,
      since: new Date(r.created_at as string).toISOString(),
    })),
  ];

  return (
    <>
      <h1 className="font-heading text-3xl font-extrabold text-foreground">Team</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-foreground-muted">
        Moderators can handle reports and verification requests. They can&apos;t add or remove staff. Access starts and
        ends straight away.
      </p>
      <TeamManager
        members={members}
        log={log.map((l) => ({
          action: l.action as "added" | "removed",
          at: new Date(l.at as string).toISOString(),
          actor: (l.actor as string) ?? "someone",
          target: (l.target as string) ?? "someone",
        }))}
      />
    </>
  );
}
