import Image from "next/image";
import Link from "next/link";
import { formatNairaShort } from "@/lib/utils";
import { editionLabel, type ArtworkRecord } from "@/lib/artworks-db";

/** An artist's published works on their public profile. */
export function WorksGrid({ works }: { works: ArtworkRecord[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {works.map((w) => {
        const sold = w.status === "sold" || (w.editionSize !== null && w.editionsSold >= w.editionSize);
        return (
          <li key={w.id}>
            <Link href={`/works/${w.id}`} className="group block">
              <span className="relative block aspect-square overflow-hidden rounded-xl border border-border bg-surface-raised">
                <Image
                  src={w.imageUrl}
                  alt={w.title}
                  fill
                  sizes="(min-width: 640px) 240px, 45vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {sold && (
                  <span className="absolute left-2 top-2 rounded-full bg-background/85 px-2.5 py-0.5 text-[10px] font-bold text-foreground-muted">
                    Sold
                  </span>
                )}
              </span>
              <span className="mt-2 flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate font-heading text-sm font-bold text-foreground group-hover:text-accent">
                    {w.title}
                  </span>
                  <span className="block truncate text-xs text-foreground-subtle">{editionLabel(w)}</span>
                </span>
                {w.forSale && w.price && !sold && (
                  <span className="flex-shrink-0 font-heading text-sm font-bold text-accent">{formatNairaShort(w.price)}</span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
