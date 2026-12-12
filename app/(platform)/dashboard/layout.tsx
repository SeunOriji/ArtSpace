import { enforceArea } from "@/lib/auth";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { ensureCurrentProfile } from "@/lib/profiles";
import { StandingBanner } from "@/components/layout/standing-banner";
import { twoStepRequired } from "@/lib/two-step";
import { TwoStepRequired } from "@/components/security/two-step-required";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await enforceArea("artist");
  const profile = await ensureCurrentProfile();
  // Terms 6.1: artists need 2-step sign-in once it's switched on.
  if (await twoStepRequired()) return <TwoStepRequired />;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar avatarUrl={profile?.avatarUrl ?? null} />
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">
          <StandingBanner />
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
