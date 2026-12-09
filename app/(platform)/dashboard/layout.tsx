import { enforceArea } from "@/lib/auth";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { ensureCurrentProfile } from "@/lib/profiles";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await enforceArea("artist");
  const profile = await ensureCurrentProfile();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar avatarUrl={profile?.avatarUrl ?? null} />
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
