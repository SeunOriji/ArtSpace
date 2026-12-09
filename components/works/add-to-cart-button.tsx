"use client";

import Link from "next/link";
import { Check, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";
import { collectorWorkToCartItem, type CollectorWork } from "@/lib/collector-works";
import { useCartStore } from "@/store/cart.store";
import { useIsInCart } from "@/components/collector/marketplace/cart-panel";

/** Adds a work to the collector's cart, then offers the way to the marketplace cart. */
export function AddToCartButton({ listing }: { listing: CollectorWork }) {
  const inCart = useIsInCart(listing.id);
  const toggleItem = useCartStore((s) => s.toggleItem);

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <button
        type="button"
        onClick={() => toggleItem(collectorWorkToCartItem(listing))}
        aria-pressed={inCart}
        className={cn(
          "flex flex-1 items-center justify-center gap-2 rounded-xl border px-5 py-3.5 text-sm font-bold transition-colors",
          inCart
            ? "border-accent bg-surface-raised text-foreground hover:bg-surface-overlay"
            : "border-accent bg-accent text-white hover:bg-accent-hover"
        )}
      >
        {inCart ? <Check size={16} /> : <ShoppingCart size={16} />}
        {inCart ? "In your cart. Remove" : "Add to cart"}
      </button>
      {inCart && (
        <Link
          href="/collector/marketplace"
          className="flex items-center justify-center rounded-xl border border-border px-5 py-3.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
        >
          Go to cart
        </Link>
      )}
    </div>
  );
}
