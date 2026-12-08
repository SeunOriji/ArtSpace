"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Bookmark, ShoppingCart } from "lucide-react";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { CollectorWorkCard } from "@/components/collector/marketplace/marketplace-view";
import { useCartItems } from "@/components/collector/marketplace/cart-panel";
import { collectorWorks } from "@/lib/collector-works";
import { formatNaira } from "@/lib/utils";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { useInteractionsStore } from "@/store/interactions.store";

export function SavedView() {
  const hasMounted = useHasMounted();
  const savedIds = useInteractionsStore((s) => s.savedWorkIds);
  const cartItems = useCartItems();

  const saved = useMemo(
    () => (hasMounted ? collectorWorks.filter((w) => savedIds[w.id]) : []),
    [hasMounted, savedIds]
  );
  const savedValue = saved.reduce((sum, w) => sum + w.price, 0);

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="Saved"
        description={
          saved.length > 0
            ? `${saved.length} ${saved.length === 1 ? "work" : "works"} you're keeping an eye on, worth ${formatNaira(savedValue)} together.`
            : "Works you save from Discover and the Marketplace wait here until you're ready."
        }
        actions={
          cartItems.length > 0 && (
            <Link
              href="/collector/marketplace"
              className="flex items-center gap-2 rounded-xl border border-accent bg-surface-raised px-3.5 py-2 text-sm font-bold text-foreground transition-colors hover:bg-surface-overlay"
            >
              <ShoppingCart size={16} />
              Go to cart
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 font-heading text-[11px] font-extrabold text-white">
                {cartItems.length}
              </span>
            </Link>
          )
        }
      />

      {!hasMounted ? null : saved.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-overlay text-gold">
            <Bookmark size={20} />
          </span>
          <p className="mt-4 font-heading text-lg font-extrabold text-foreground">Nothing saved yet</p>
          <p className="mt-1.5 max-w-sm text-sm text-foreground-muted">
            Tap the heart on any work to save it. You&apos;ll see price drops and new editions here first.
          </p>
          <Link
            href="/collector/marketplace"
            className="mt-5 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
          >
            Browse the marketplace
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 lg:gap-x-5 xl:grid-cols-4">
          {saved.map((w) => (
            <CollectorWorkCard key={w.id} work={w} />
          ))}
        </div>
      )}
    </div>
  );
}
