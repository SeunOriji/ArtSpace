import Image from "next/image";
import { cn, initialsFromName } from "@/lib/utils";

/** A profile photo, or the person's initials when they haven't added one. Size and shape come from className. */
export function Avatar({
  name,
  url,
  sizes,
  className,
  eager,
}: {
  name: string;
  url: string | null | undefined;
  /** The rendered width, e.g. "36px", so the browser fetches a small file. */
  sizes: string;
  className?: string;
  /** Load straight away, for a photo at the top of the page. */
  eager?: boolean;
}) {
  return (
    <span className={cn("relative flex flex-shrink-0 items-center justify-center overflow-hidden", className)}>
      {url ? <Image src={url} alt="" fill sizes={sizes} loading={eager ? "eager" : undefined} className="object-cover" /> : initialsFromName(name || "?")}
    </span>
  );
}
