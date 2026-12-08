"use client";

import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { useIsInCart } from "@/components/collector/marketplace/cart-panel";
import { collectorWorkToCartItem } from "@/lib/collector-works";
import type { Drop } from "@/lib/drops";
import { cn, formatNairaShort } from "@/lib/utils";
import { useCartStore } from "@/store/cart.store";

export function DropsView({ drops }: { drops: Drop[] }) {
  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="Drops"
        description="Limited editions on sale now, with how many are left in each run."
      />

      <section aria-labelledby="live-drops" className="mt-8">
        <h2 id="live-drops" className="mb-4 flex items-center gap-2 font-heading text-lg font-extrabold text-foreground">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
          Open now
        </h2>
        {drops.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <p className="font-heading text-lg font-bold text-foreground">No limited editions on sale</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-foreground-muted">
              When an artist lists a work as an edition, it shows up here.{" "}
              <Link href="/collector/marketplace" className="font-semibold text-accent hover:underline">
                Browse the marketplace
              </Link>
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {drops.map((d) => (
              <LiveDrop key={d.id} drop={d} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function LiveDrop({ drop }: { drop: Drop }) {
  const inCart = useIsInCart(drop.work.id);
  const toggleItem = useCartStore((s) => s.toggleItem);
  const left = drop.editionSize - drop.claimed;
  const claimedPct = Math.round((drop.claimed / drop.editionSize) * 100);

  return (
    <article className="flex gap-4 rounded-2xl border border-border bg-surface p-4">
      <div className="relative aspect-[4/5] w-28 flex-shrink-0 overflow-hidden rounded-lg border border-border bg-surface-overlay sm:w-32">
        {drop.work.image && (
          <Image src={drop.work.image} alt={drop.name} fill sizes="128px" className="object-cover" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-heading text-base font-bold leading-snug text-foreground">
              <Link href={drop.work.href ?? `/works/${drop.id}`} className="hover:text-accent">
                {drop.name}
              </Link>
            </h3>
            <p className="truncate text-xs text-foreground-subtle">{drop.work.artist}</p>
          </div>
          <p className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">{formatNairaShort(drop.work.price)}</p>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground-muted">{drop.note}</p>

        <div className="mt-auto pt-3">
          <div className="mb-1.5 flex justify-between text-[11px] font-semibold">
            <span className="text-foreground">
              {left} of {drop.editionSize} left
            </span>
            <span className="text-foreground-subtle">{claimedPct}% claimed</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-surface-overlay"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={drop.editionSize}
            aria-valuenow={drop.claimed}
            aria-label={`${drop.claimed} of ${drop.editionSize} editions claimed`}
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${claimedPct}%` }} />
          </div>
          <button
            type="button"
            onClick={() => toggleItem(collectorWorkToCartItem(drop.work))}
            aria-pressed={inCart}
            className={cn(
              "mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-bold transition-colors",
              inCart
                ? "border-accent bg-surface-raised text-foreground hover:bg-surface-overlay"
                : "border-accent bg-accent text-white hover:bg-accent-hover"
            )}
          >
            {inCart ? (
              <>
                <Check size={14} />
                In cart
              </>
            ) : (
              "Add to cart"
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
