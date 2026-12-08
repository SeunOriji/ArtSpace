"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Info, Receipt } from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { toStatus, useOrdersStore, type OrderRecord, type OrderStatus } from "@/store/orders.store";

const shortDate = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });

const STATUS_LABEL: Record<OrderStatus, string> = {
  "awaiting-payment": "Awaiting payment",
  paid: "Paid, ready to ship",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<OrderStatus, string> = {
  "awaiting-payment": "bg-gold/15 text-gold",
  paid: "bg-accent/15 text-accent",
  shipped: "bg-surface-overlay text-foreground",
  delivered: "bg-emerald-500/15 text-emerald-400",
  cancelled: "bg-surface-overlay text-foreground-subtle",
};

type Tab = "open" | "done";

/** Orders for the signed-in artist's works, with the next step for each. */
export function SalesView() {
  const loaded = useOrdersStore((s) => s.loaded);
  const sales = useOrdersStore((s) => s.sales);
  const [tab, setTab] = useState<Tab>("open");

  const open = sales.filter((o) => ["awaiting_payment", "paid", "shipped"].includes(o.status));
  const done = sales.filter((o) => o.status === "delivered" || o.status === "cancelled");
  const earned = sales.filter((o) => o.status === "delivered").reduce((sum, o) => sum + o.subtotal - o.discount, 0);
  const shown = tab === "open" ? open : done;

  return (
    <div className="mx-auto max-w-[1000px]">
      <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">Sales</h1>
      <p className="mt-1.5 text-sm text-foreground-muted">Orders for your works, from payment to delivery.</p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Figure label="To do" value={String(open.filter((o) => o.status !== "shipped").length)} />
        <Figure label="On the way" value={String(open.filter((o) => o.status === "shipped").length)} />
        <Figure label="Delivered sales" value={formatNaira(earned)} />
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
        <Info size={17} className="mt-0.5 flex-shrink-0 text-accent" />
        <p className="text-xs leading-relaxed text-foreground-muted">
          Online payment isn&apos;t switched on yet. When an order comes in, agree payment with the buyer in Messages
          and confirm it here once it reaches you. Confirming marks the work, or one edition of it, as sold.
        </p>
      </div>

      <div className="mt-6 flex gap-2">
        {(
          [
            ["open", `Open ${open.length}`],
            ["done", `Finished ${done.length}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              tab === key ? "bg-accent text-white" : "border border-border-subtle bg-surface text-foreground-muted hover:text-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-4">
        {!loaded ? (
          <p className="py-16 text-center text-sm text-foreground-subtle">Loading orders…</p>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-overlay text-gold">
              <Receipt size={20} />
            </span>
            <p className="mt-4 font-heading text-lg font-extrabold text-foreground">
              {tab === "open" ? "No open orders" : "Nothing finished yet"}
            </p>
            <p className="mt-1.5 max-w-sm text-sm text-foreground-muted">
              Orders show up here when collectors buy works you&apos;ve published for sale.
            </p>
            <Link
              href="/dashboard/portfolio"
              className="mt-5 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
            >
              Go to your portfolio
            </Link>
          </div>
        ) : (
          shown.map((order) => <SaleCard key={order.id} order={order} />)
        )}
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-foreground-muted">{label}</p>
    </div>
  );
}

function SaleCard({ order }: { order: OrderRecord }) {
  const confirmPayment = useOrdersStore((s) => s.confirmPayment);
  const markShipped = useOrdersStore((s) => s.markShipped);
  const cancel = useOrdersStore((s) => s.cancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = toStatus(order.status);
  const buyer = order.buyer.name.split(" ")[0];

  async function run(task: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setError(await task());
    setBusy(false);
  }

  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-heading text-base font-bold text-foreground">Order {order.number}</p>
          <p className="mt-0.5 text-xs text-foreground-subtle">
            {order.buyer.name}, {shortDate.format(new Date(order.createdAt))}
          </p>
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", STATUS_TONE[status])}>
          {STATUS_LABEL[status]}
        </span>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {order.items.map((item) => (
          <li key={`${item.title}-${item.imageUrl}`} className="flex items-center gap-3">
            <span className="relative h-14 w-12 flex-shrink-0 overflow-hidden rounded-md border border-border bg-surface-overlay">
              <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              {item.workId ? (
                <Link href={`/works/${item.workId}`} className="block truncate text-sm font-bold text-foreground hover:underline">
                  {item.title}
                </Link>
              ) : (
                <p className="truncate text-sm font-bold text-foreground">{item.title}</p>
              )}
              <p className="truncate text-xs text-foreground-subtle">{[item.medium, item.edition].filter(Boolean).join(", ")}</p>
            </div>
            <p className="flex-shrink-0 text-sm font-bold text-foreground">{formatNaira(item.price)}</p>
          </li>
        ))}
      </ul>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border-subtle bg-background p-3.5 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-foreground-subtle">Works</dt>
          <dd className="font-semibold text-foreground">{formatNaira(order.subtotal - order.discount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-foreground-subtle">Shipping</dt>
          <dd className="font-semibold text-foreground">{formatNaira(order.shipping)}</dd>
        </div>
        <div>
          <dt className="text-xs text-foreground-subtle">Buyer pays</dt>
          <dd className="font-semibold text-accent">{formatNaira(order.total)}</dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-xs text-foreground-subtle">Deliver to</dt>
          <dd className="whitespace-pre-line text-xs font-semibold text-foreground">{order.deliveryAddress}</dd>
        </div>
      </dl>

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-400">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {status === "awaiting-payment" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => confirmPayment(order.id))}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              Confirm payment received
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => cancel(order.id))}
              className="rounded-xl px-3 py-2.5 text-sm font-bold text-foreground-muted transition-colors hover:text-foreground"
            >
              Cancel order
            </button>
          </>
        )}
        {status === "paid" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => markShipped(order.id))}
            className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            Mark as shipped
          </button>
        )}
        {status === "shipped" && (
          <p className="text-xs font-semibold text-foreground-subtle">Waiting for {buyer} to confirm it arrived.</p>
        )}
        {status !== "cancelled" && (
          <Link
            href={`/dashboard/messages?with=${encodeURIComponent(order.buyer.username)}`}
            className="ml-auto text-sm font-bold text-accent hover:text-accent-hover"
          >
            Message {buyer}
          </Link>
        )}
      </div>
    </article>
  );
}
