import Image from "next/image";
import { cn, initialsFromName } from "@/lib/utils";

/** A profile photo, or the person's initials when they haven't added one. Size and shape come from className. */
export function Avatar({
  name,
  url,
  sizes,
  className,
}: {
  name: string;
  url: string | null | undefined;
  /** The rendered width, e.g. "36px", so the browser fetches a small file. */
  sizes: string;
  className?: string;
}) {
  return (
    <span className={cn("relative flex flex-shrink-0 items-center justify-center overflow-hidden", className)}>
      {url ? <Image src={url} alt="" fill sizes={sizes} className="object-cover" /> : initialsFromName(name || "?")}
    </span>
  );
}
