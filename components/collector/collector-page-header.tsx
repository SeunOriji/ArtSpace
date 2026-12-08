import type { ReactNode } from "react";

/** Title row shared by the collector pages that have no toolbar of their own. */
export function CollectorPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-foreground-muted">{description}</p>
      </div>
      {actions && <div className="flex flex-shrink-0 items-center gap-2.5">{actions}</div>}
    </header>
  );
}
