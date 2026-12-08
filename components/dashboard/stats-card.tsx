import Link from "next/link";
import { Banknote, Heart, MessageCircle, ShoppingBag } from "lucide-react";
import { formatNairaShort } from "@/lib/utils";
import type { ArtistHome } from "@/lib/artist-home";

export function StatsCard({ stats }: { stats: ArtistHome["stats"] }) {
  const tiles = [
    { label: "Likes on your works", value: String(stats.likes), icon: Heart },
    { label: "Comments", value: String(stats.comments), icon: MessageCircle },
    { label: "Orders", value: String(stats.orders), icon: ShoppingBag },
    { label: "Paid to you", value: formatNairaShort(stats.earnings), icon: Banknote },
  ];
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">Last 7 days</h3>
        <Link
          href="/dashboard/analytics"
          className="rounded-full bg-surface-raised px-2.5 py-1 text-[10px] font-medium text-foreground-muted hover:text-foreground"
        >
          Analytics
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {tiles.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex flex-col gap-2 rounded-xl bg-surface-raised p-3">
            <Icon size={14} className="text-foreground-subtle" />
            <p className="font-heading text-xl font-bold text-foreground">{value}</p>
            <p className="text-xs text-foreground-muted">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
