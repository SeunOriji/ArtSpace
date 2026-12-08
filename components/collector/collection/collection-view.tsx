"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, LayoutGrid, ShieldCheck } from "lucide-react";
import { CollectorPageHeader } from "@/components/collector/collector-page-header";
import { CertificateDialog } from "@/components/collector/collection/certificate-dialog";
import { useCollection, type CollectionPiece } from "@/hooks/use-collection";
import { cn, formatNaira, formatNairaShort } from "@/lib/utils";
import { useOrdersStore, type OrderStatus } from "@/store/orders.store";

const monthYear = new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" });

const deliverySteps: { status: OrderStatus; label: string }[] = [
  { status: "awaiting-payment", label: "Ordered" },
  { status: "paid", label: "Paid" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

export function CollectionView() {
  const loaded = useOrdersStore((s) => s.loaded);
  const pieces = useCollection();
  const [certificateFor, setCertificateFor] = useState<CollectionPiece | null>(null);

  const owned = pieces.filter((p) => p.status === "delivered");
  const onTheWay = pieces.filter((p) => p.status !== "delivered");

  const summary = useMemo(
    () => ({
      works: pieces.length,
      artists: new Set(pieces.map((p) => p.artist)).size,
      paid: pieces.filter((p) => p.status !== "awaiting-payment").reduce((sum, p) => sum + p.price, 0),
    }),
    [pieces]
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
      <CollectorPageHeader
        title="My Collection"
        description={
          pieces.length > 0
            ? "Every work you've bought, with its certificate of authenticity and delivery status."
            : "Works you buy on ArtSpace live here, each with its own certificate of authenticity."
        }
        actions={
          <Link
            href="/collector/marketplace"
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-surface-raised"
          >
            Browse marketplace
          </Link>
        }
      />

      {!loaded ? (
        <p className="py-16 text-center text-sm text-foreground-subtle">Loading your collection…</p>
      ) : pieces.length === 0 ? (
        <EmptyCollection />
      ) : (
        <>
          <dl className="mb-9 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-surface">
            <SummaryFigure label={summary.works === 1 ? "Work" : "Works"} value={String(summary.works)} />
            <SummaryFigure label={summary.artists === 1 ? "Artist supported" : "Artists supported"} value={String(summary.artists)} />
            <SummaryFigure label="Paid in total" value={formatNairaShort(summary.paid)} />
          </dl>

          {onTheWay.length > 0 && (
            <section aria-labelledby="on-the-way" className="mb-10">
              <h2 id="on-the-way" className="mb-3 font-heading text-lg font-extrabold text-foreground">
                On its way
              </h2>
              <ul className="flex flex-col gap-3">
                {onTheWay.map((piece) => (
                  <DeliveryRow key={`${piece.orderId}-${piece.id}`} piece={piece} />
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="in-collection">
            <h2 id="in-collection" className="mb-4 font-heading text-lg font-extrabold text-foreground">
              In your collection
            </h2>
            {owned.length === 0 ? (
              <p className="text-sm text-foreground-muted">
                Works appear here once you confirm they&apos;ve arrived.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {owned.map((piece) => (
                  <FramedWork
                    key={`${piece.orderId}-${piece.id}`}
                    piece={piece}
                    onShowCertificate={() => setCertificateFor(piece)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <CertificateDialog piece={certificateFor} onOpenChange={(open) => !open && setCertificateFor(null)} />
    </div>
  );
}

function SummaryFigure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse px-4 py-4 sm:px-6 sm:py-5">
      <dt className="mt-1 text-xs text-foreground-subtle sm:text-sm">{label}</dt>
      <dd className="font-heading text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">{value}</dd>
    </div>
  );
}

/** A work hung in a mat: the piece sits inside a raised border, like a framed print. */
function FramedWork({ piece, onShowCertificate }: { piece: CollectionPiece; onShowCertificate: () => void }) {
  return (
    <article className="flex flex-col">
      <div className="rounded-xl border border-border-subtle bg-surface-raised p-3 sm:p-4">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] border border-background bg-surface-overlay shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7)]">
          {piece.image && (
            <Image
              src={piece.image}
              alt={piece.title}
              fill
              sizes="(min-width: 1280px) 260px, (min-width: 1024px) 30vw, (min-width: 480px) 45vw, 90vw"
              className="object-cover"
            />
          )}
        </div>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-heading text-[15px] font-bold text-foreground">{piece.title}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-foreground-subtle">
            {piece.artist}
            <BadgeCheck size={12} className="flex-shrink-0 text-gold" />
          </p>
        </div>
        <p className="flex-shrink-0 text-xs text-foreground-subtle">{monthYear.format(new Date(piece.acquiredAt))}</p>
      </div>
      <button
        type="button"
        onClick={onShowCertificate}
        className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-gold/40 py-2 text-xs font-bold text-gold transition-colors hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        <ShieldCheck size={14} />
        View certificate
      </button>
    </article>
  );
}

function DeliveryRow({ piece }: { piece: CollectionPiece }) {
  const confirmDelivery = useOrdersStore((s) => s.confirmDelivery);
  const cancel = useOrdersStore((s) => s.cancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentStep = deliverySteps.findIndex((s) => s.status === piece.status);
  const firstName = piece.artist.split(" ")[0];

  async function run(task: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setError(await task());
    setBusy(false);
  }

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 xl:flex-row xl:items-center xl:gap-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-md border border-border bg-surface-overlay">
          {piece.image && <Image src={piece.image} alt="" fill sizes="56px" className="object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="truncate font-heading text-[15px] font-bold text-foreground">{piece.title}</p>
          <p className="truncate text-xs text-foreground-subtle">
            {piece.artist}, order {piece.orderNumber}, {shortDate.format(new Date(piece.acquiredAt))}
          </p>
          <p className="mt-1 text-xs text-foreground-muted">
            {piece.status === "awaiting-payment"
              ? `${formatNaira(piece.price)}. Pay ${firstName} as you agree in Messages; they confirm it here.`
              : `${formatNaira(piece.price)}. Confirm it here once it arrives.`}
          </p>
          {error && <p role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
        </div>
      </div>

      <ol className="flex items-center gap-2" aria-label="Delivery progress">
        {deliverySteps.map((step, i) => {
          const done = i <= currentStep;
          return (
            <li key={step.status} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden className={cn("h-px w-5 sm:w-8", done ? "bg-accent" : "bg-border")} />}
              <span
                className={cn(
                  "flex items-center gap-1.5 text-xs font-semibold",
                  done ? "text-foreground" : "text-foreground-subtle"
                )}
                aria-current={i === currentStep ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border",
                    done ? "border-accent bg-accent text-white" : "border-border"
                  )}
                >
                  {done && <Check size={10} strokeWidth={3} />}
                </span>
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {piece.status === "shipped" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => confirmDelivery(piece.orderId))}
          className="flex-shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          Confirm delivery
        </button>
      ) : piece.status === "awaiting-payment" ? (
        <div className="flex flex-shrink-0 items-center gap-3">
          <Link
            href={`/collector/messages?with=${encodeURIComponent(piece.artistUsername)}`}
            className="text-sm font-bold text-accent hover:text-accent-hover"
          >
            Message {firstName}
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => cancel(piece.orderId))}
            className="text-sm font-bold text-foreground-muted transition-colors hover:text-foreground"
          >
            Cancel order
          </button>
        </div>
      ) : (
        <p className="flex-shrink-0 text-xs font-semibold text-foreground-subtle">Waiting for {firstName} to ship</p>
      )}
    </li>
  );
}

function EmptyCollection() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-overlay text-gold">
        <LayoutGrid size={20} />
      </span>
      <p className="mt-4 font-heading text-lg font-extrabold text-foreground">Your collection is empty</p>
      <p className="mt-1.5 max-w-sm text-sm text-foreground-muted">
        Buy a verified original and it will appear here with its certificate of authenticity.
      </p>
      <Link
        href="/collector/marketplace"
        className="mt-5 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-hover"
      >
        Find your first piece
      </Link>
    </div>
  );
}
