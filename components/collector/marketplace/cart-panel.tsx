"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { CheckCircle2, Info, ShoppingCart, Tag, Trash2, X } from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { SHIPPING_PER_ITEM } from "@/lib/collector-works";
import { DEFAULT_DELIVERY_ADDRESS, useCartStore, type CartItem } from "@/store/cart.store";
import { useOrdersStore } from "@/store/orders.store";
import { isRealWork } from "@/store/interactions.store";
import { placeOrder, type PlacedOrder } from "@/app/actions/orders";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useHasMounted } from "@/hooks/use-has-mounted";

import { PROMO_CODES } from "@/lib/pricing";

/** Cart items from the persisted store; empty until mounted to avoid a hydration mismatch. */
export function useCartItems(): CartItem[] {
  const hasMounted = useHasMounted();
  const items = useCartStore((s) => s.items);
  return hasMounted ? items : [];
}

/** Whether a work is in the cart; false until mounted to avoid a hydration mismatch. */
export function useIsInCart(id: string): boolean {
  const hasMounted = useHasMounted();
  const inCart = useCartStore((s) => s.items.some((i) => i.id === id));
  return hasMounted && inCart;
}

export function cartTotals(items: CartItem[], discountRate = 0) {
  const subtotal = items.reduce((sum, w) => sum + w.price, 0);
  const discount = Math.round(subtotal * discountRate);
  const shipping = items.length * SHIPPING_PER_ITEM;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

export function itemCountLabel(n: number) {
  return n === 1 ? "1 item" : `${n} items`;
}

interface CartPanelProps {
  onClose?: () => void;
  className?: string;
}

export function CartPanel({ onClose, className }: CartPanelProps) {
  const items = useCartItems();
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clear);
  const loadOrders = useOrdersStore((s) => s.load);
  const deliveryAddress = useCartStore((s) => s.deliveryAddress);
  const buyerName = useCurrentUser()?.name;
  const [promoInput, setPromoInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [placedOrders, setPlacedOrders] = useState<PlacedOrder[] | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const placedTotal = placedOrders?.reduce((sum, o) => sum + o.total, 0) ?? 0;
  const placedCount = placedOrders?.reduce((sum, o) => sum + o.itemCount, 0) ?? 0;

  const discountRate = appliedCode ? PROMO_CODES[appliedCode] : 0;
  const totals = cartTotals(items, discountRate);

  function handleApplyPromo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    if (PROMO_CODES[code] !== undefined) {
      setAppliedCode(code);
      setPromoError(null);
      setPromoInput("");
    } else {
      setPromoError("That code isn't valid.");
    }
  }

  async function handleCheckout() {
    if (items.length === 0) return;
    if (items.some((i) => !isRealWork(i.id)))
      return setCheckoutError("Some works in your cart are samples and can't be bought. Remove them to check out.");
    if (deliveryAddress.trim().length < 8) return setCheckoutError("Add a delivery address first.");
    setPlacing(true);
    setCheckoutError(null);
    try {
      const result = await placeOrder({ workIds: items.map((i) => i.id), promoCode: appliedCode, deliveryAddress });
      if (!result.ok) return setCheckoutError(result.error);
      clearCart();
      setAppliedCode(null);
      setPlacedOrders(result.orders);
      void loadOrders().catch(() => {});
    } catch {
      setCheckoutError("Couldn't place the order. Check your connection and try again.");
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-surface", className)}>
      <div className="flex flex-none items-center justify-between border-b border-border px-5 py-4">
        <div className="flex items-baseline gap-2">
          <h2 className="font-heading text-lg font-extrabold text-foreground">
            {placedOrders ? "Order placed" : "Your cart"}
          </h2>
          {!placedOrders && (
            <span className="text-sm font-semibold text-foreground-subtle">{itemCountLabel(items.length)}</span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-raised text-foreground-muted transition-colors hover:text-foreground"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {placedOrders ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-7 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 size={28} />
          </span>
          <p className="font-heading text-lg font-extrabold text-foreground">Thank you for your order</p>
          <p className="text-sm text-foreground-muted">
            {placedOrders.map((o) => o.number).join(", ")}. {itemCountLabel(placedCount)}, {formatNaira(placedTotal)}
          </p>
          <p className="max-w-[300px] text-xs leading-relaxed text-foreground-subtle">
            Online payment isn&apos;t switched on yet. Agree how to pay with{" "}
            {placedOrders.length === 1 ? placedOrders[0].artistName : "each artist"} in Messages; they confirm the
            payment, then ship. Track it in My Collection.
          </p>
          <button
            type="button"
            onClick={() => {
              setPlacedOrders(null);
              onClose?.();
            }}
            className="mt-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
          >
            Continue browsing
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-overlay text-accent">
            <ShoppingCart size={24} />
          </span>
          <p className="font-heading text-base font-extrabold text-foreground">Your cart is empty</p>
          <p className="max-w-[240px] text-sm leading-relaxed text-foreground-subtle">
            Add a work from the marketplace to start building your collection.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
            {items.map((w) => (
              <div key={w.id} className="flex gap-3 rounded-xl border border-border-subtle bg-background p-3">
                <div className="relative h-[76px] w-[68px] flex-shrink-0 overflow-hidden rounded-lg bg-surface-overlay">
                  {w.image && <Image src={w.image} alt={w.title} fill sizes="68px" className="object-cover" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-heading text-sm font-bold text-foreground">{w.title}</p>
                    <button
                      type="button"
                      onClick={() => removeItem(w.id)}
                      aria-label={`Remove ${w.title} from cart`}
                      className="flex-shrink-0 text-foreground-subtle transition-colors hover:text-red-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="truncate text-xs text-foreground-muted">
                    {w.artist} · {w.mediumLabel}
                  </p>
                  <p className="truncate text-[11px] text-foreground-subtle">
                    Ships from {w.city ?? "the artist's studio"} · 5–8 days
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                    <span className="truncate text-[11px] font-semibold text-emerald-400">{w.edition}</span>
                    <span className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">{formatNaira(w.price)}</span>
                  </div>
                </div>
              </div>
            ))}

            <form
              onSubmit={handleApplyPromo}
              className="flex items-center gap-2.5 rounded-xl border border-dashed border-border px-3 py-2"
            >
              <Tag size={15} className="flex-shrink-0 text-gold" />
              <label htmlFor="promo-code" className="sr-only">
                Promo or gift code
              </label>
              <input
                id="promo-code"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value);
                  setPromoError(null);
                }}
                placeholder={appliedCode ? `${appliedCode} applied` : "Promo or gift code"}
                className="min-w-0 flex-1 bg-transparent py-1 text-sm text-foreground placeholder-foreground-subtle outline-none"
              />
              <button type="submit" className="flex-shrink-0 text-xs font-bold text-gold transition-colors hover:text-gold-hover">
                Apply
              </button>
            </form>
            {promoError && <p className="-mt-1.5 text-xs text-red-400">{promoError}</p>}

            <DeliveryAddress buyerName={buyerName} />
          </div>

          <div className="flex-none border-t border-border bg-surface-raised px-5 py-4">
            <dl className="mb-4 flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-foreground-muted">Subtotal ({items.length})</dt>
                <dd className="font-bold text-foreground">{formatNaira(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-foreground-muted">Promo ({appliedCode})</dt>
                  <dd className="font-bold text-emerald-400">−{formatNaira(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-foreground-muted">Insured shipping</dt>
                <dd className="font-bold text-foreground">{formatNaira(totals.shipping)}</dd>
              </div>
              <div className="my-0.5 h-px bg-border" />
              <div className="flex items-baseline justify-between">
                <dt className="font-bold text-foreground">Total</dt>
                <dd className="font-heading text-xl font-extrabold text-accent">{formatNaira(totals.total)}</dd>
              </div>
            </dl>
            {checkoutError && (
              <p role="alert" className="mb-3 text-xs text-red-400">
                {checkoutError}
              </p>
            )}
            <button
              type="button"
              onClick={handleCheckout}
              disabled={placing}
              className="block w-full rounded-xl bg-accent py-3.5 text-center text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {placing ? "Placing order…" : "Place order"}
            </button>
            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-foreground-subtle">
              <Info size={12} className="flex-shrink-0" />
              You pay the artist directly for now; online payment is coming.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function DeliveryAddress({ buyerName }: { buyerName?: string }) {
  const hasMounted = useHasMounted();
  const storedAddress = useCartStore((s) => s.deliveryAddress);
  const setDeliveryAddress = useCartStore((s) => s.setDeliveryAddress);
  const address = hasMounted ? storedAddress : DEFAULT_DELIVERY_ADDRESS;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  function startEditing() {
    setDraft(address);
    setEditing(true);
  }

  function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = draft.trim();
    if (next.length < 8) return;
    setDeliveryAddress(next);
    setEditing(false);
  }

  return (
    <div className="rounded-xl border border-border-subtle bg-background p-3.5">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-foreground-muted">Deliver to</p>
      {editing ? (
        <form onSubmit={handleSave} className="flex flex-col gap-2.5">
          <label htmlFor="delivery-address" className="sr-only">
            Delivery address
          </label>
          <textarea
            id="delivery-address"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            autoFocus
            autoComplete="street-address"
            placeholder="Street, area, city"
            className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder-foreground-subtle outline-none focus:border-gold"
          />
          {draft.trim().length > 0 && draft.trim().length < 8 && (
            <p className="text-xs text-red-400">Add the street, area and city.</p>
          )}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={draft.trim().length < 8}
              className="text-xs font-bold text-gold transition-colors hover:text-gold-hover disabled:opacity-50"
            >
              Save address
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs font-bold text-foreground-muted transition-colors hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm leading-relaxed text-foreground-muted">
            {buyerName || "Your name"}
            <br />
            {address || "No address yet. Add one to check out."}
          </p>
          <button
            type="button"
            onClick={startEditing}
            className="flex-shrink-0 text-xs font-bold text-gold transition-colors hover:text-gold-hover"
          >
            {address ? "Change" : "Add"}
          </button>
        </div>
      )}
    </div>
  );
}
