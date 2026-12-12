import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { BadgeCheck, Pencil } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ShareButton } from "@/components/share-button";
import { Avatar } from "@/components/profile/avatar";
import { AddToCartButton } from "@/components/works/add-to-cart-button";
import { WorkActions } from "@/components/works/work-actions";
import { ReportButton } from "@/components/report/report-dialog";
import { editionLabel, getArtwork, MEDIUMS } from "@/lib/artworks-db";
import { getProfileById, isVerifiedArtist } from "@/lib/profiles";
import { isUpcoming, toListing } from "@/lib/listings";
import { formatNaira } from "@/lib/utils";

// Shown on the server, so the time zone is fixed: most ArtSpace artists and buyers are in Nigeria.
const releaseFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Lagos",
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { userId } = await auth();
  const work = await getArtwork(id, userId);
  if (!work) return { title: "Work not found" };
  return {
    title: `${work.title} by ${work.artistName}`,
    description: work.description.slice(0, 160) || `${work.title}, ${MEDIUMS[work.medium].toLowerCase()} by ${work.artistName}.`,
    openGraph: { images: [work.imageUrl] },
  };
}

/** A single work: photo, details, price, the Proof-of-Craft video and process shots. Public once published. */
export default async function WorkPage({ params }: Props) {
  const { id } = await params;
  const { userId } = await auth();
  const work = await getArtwork(id, userId);
  if (!work) notFound();
  const artist = await getProfileById(work.artistId);
  const isOwner = userId === work.artistId;
  const listing = toListing(work);
  const verified = await isVerifiedArtist(work.artistId);
  const upcoming = isUpcoming(work);
  const soldOut = work.status === "sold" || (work.editionSize !== null && work.editionsSold >= work.editionSize);

  const details = [
    { label: "Medium", value: MEDIUMS[work.medium] },
    { label: "Materials", value: work.materials },
    { label: "Size", value: work.dimensions },
    { label: "Year", value: work.year ? String(work.year) : "" },
    { label: "Edition", value: editionLabel(work) },
  ].filter((d) => d.value);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {work.status === "draft" && (
          <p className="mb-6 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold">
            This is a draft. Only you can see it until you publish it.
          </p>
        )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            <Image
              src={work.imageUrl}
              alt={work.title}
              width={1600}
              height={2000}
              priority
              sizes="(min-width: 1024px) 640px, 100vw"
              className="h-auto max-h-[80vh] w-full object-contain"
            />
          </div>

          <div className="flex flex-col gap-6">
            <div>
              <h1 className="font-heading text-3xl font-extrabold leading-tight text-foreground sm:text-4xl">{work.title}</h1>
              {artist && (
                <Link href={`/u/${artist.username}`} className="mt-4 inline-flex items-center gap-3 rounded-xl pr-3 hover:bg-surface-raised">
                  <Avatar
                    name={work.artistName}
                    url={artist.avatarUrl}
                    sizes="40px"
                    className="h-10 w-10 rounded-full bg-gradient-to-br from-accent to-gold font-heading text-sm font-extrabold text-background"
                  />
                  <span>
                    <span className="flex items-center gap-1 text-sm font-bold text-foreground">
                      {work.artistName}
                      {verified && <BadgeCheck size={14} className="text-gold" aria-label="Verified artist" />}
                    </span>
                    <span className="block text-xs text-foreground-subtle">
                      {[`@${artist.username}`, artist.location].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </Link>
              )}
            </div>

            {work.forSale && work.price && (
              <div className="rounded-2xl border border-border bg-surface p-5">
                <p className="font-heading text-3xl font-extrabold text-accent">{formatNaira(work.price)}</p>
                <p className="mt-1 text-sm text-foreground-muted">
                  {soldOut
                    ? "Sold"
                    : upcoming
                      ? `A timed drop. It goes on sale ${releaseFormat.format(new Date(work.releaseAt!))} (Lagos time). Get a reminder on the Drops page.`
                      : "Paid into escrow and released to the artist when you confirm delivery."}
                </p>
                {upcoming && !isOwner && (
                  <Link
                    href="/collector/drops"
                    className="mt-4 inline-flex rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground hover:bg-surface-raised"
                  >
                    Remind me when it drops
                  </Link>
                )}
                {listing && !isOwner && (
                  <div className="mt-4">
                    <AddToCartButton listing={listing} />
                  </div>
                )}
              </div>
            )}
            {!work.forSale && (
              <p className="rounded-2xl border border-border bg-surface p-5 text-sm text-foreground-muted">
                This work isn&apos;t for sale. You can ask the artist about a commission from their profile.
              </p>
            )}

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              {details.map((d) => (
                <div key={d.label}>
                  <dt className="text-foreground-subtle">{d.label}</dt>
                  <dd className="mt-0.5 font-semibold text-foreground">{d.value}</dd>
                </div>
              ))}
            </dl>

            {work.status !== "draft" && (
              <WorkActions
                workId={work.id}
                workTitle={work.title}
                likeCount={work.likeCount}
                likedByViewer={work.likedByViewer}
                commentCount={work.commentCount}
                signedIn={!!userId}
              />
            )}

            <div className="flex flex-wrap gap-2">
              {isOwner && work.status !== "sold" && (
                <Link
                  href={`/dashboard/portfolio/${work.id}/edit`}
                  className="inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
                >
                  <Pencil size={15} className="text-gold" />
                  Edit work
                </Link>
              )}
              {work.status !== "draft" && (
                <ShareButton
                  title={`${work.title} by ${work.artistName}`}
                  path={`/works/${work.id}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"
                />
              )}
              {!isOwner && work.status !== "draft" && (
                <ReportButton kind="work" targetId={work.id} signedIn={!!userId} className={"inline-flex items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-raised"} />
              )}
            </div>

            {work.description && (
              <section>
                <h2 className="font-heading text-lg font-bold text-foreground">The story behind it</h2>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-foreground-muted">{work.description}</p>
              </section>
            )}
          </div>
        </div>

        {(work.craftVideoUrl || work.processShots.length > 0) && (
          <section className="mt-12">
            <h2 className="font-heading text-xl font-bold text-foreground">How it was made</h2>
            {work.craftVideoUrl && (
              <video
                src={work.craftVideoUrl}
                controls
                playsInline
                preload="metadata"
                className="mt-4 max-h-[70vh] w-full rounded-2xl border border-border bg-black"
              >
                Your browser can&apos;t play this video.
              </video>
            )}
            {work.processShots.length > 0 && (
              <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {work.processShots.map((shot, i) => (
                  <li key={`${i}-${shot.url}`}>
                    <span className="relative block aspect-square overflow-hidden rounded-xl border border-border bg-surface-raised">
                      <Image src={shot.url} alt={shot.label || `Process shot ${i + 1}`} fill sizes="(min-width: 640px) 280px, 45vw" className="object-cover" />
                    </span>
                    <span className="mt-1.5 block text-xs font-semibold text-foreground-muted">
                      {i + 1}. {shot.label || "In progress"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
