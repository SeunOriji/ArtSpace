import { enforceArea } from "@/lib/auth";
import { CollectorSidebar } from "@/components/collector/collector-sidebar";
import { CollectorBottomNav } from "@/components/collector/collector-bottom-nav";
import { ensureCurrentProfile } from "@/lib/profiles";
import { StandingBanner } from "@/components/layout/standing-banner";

export default async function CollectorLayout({ children }: { children: React.ReactNode }) {
  await enforceArea("collector");
  const profile = await ensureCurrentProfile();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <CollectorSidebar avatarUrl={profile?.avatarUrl ?? null} />
      <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">
        <StandingBanner />
        {children}
      </main>
      <CollectorBottomNav />
    </div>
  );
}
