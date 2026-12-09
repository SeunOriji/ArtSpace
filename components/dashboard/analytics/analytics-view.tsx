"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn, formatNaira, formatNairaShort } from "@/lib/utils";
import type { AnalyticsData } from "@/lib/artist-analytics";
import { ExportReportModal, type ReportData } from "@/components/dashboard/analytics/export-report-modal";

export type Range = "7d" | "30d" | "90d" | "all";

const DAY = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<Exclude<Range, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };

export const RANGES: { key: Range; label: string; long: string }[] = [
  { key: "7d", label: "7d", long: "Last 7 days" },
  { key: "30d", label: "30d", long: "Last 30 days" },
  { key: "90d", label: "90d", long: "Last 90 days" },
  { key: "all", label: "All", long: "All time" },
];

const CHART_WIDTH = 560;
const CHART_HEIGHT = 160;

const dayLabel = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function buildPath(values: number[], max: number): string {
  const stepX = CHART_WIDTH / (values.length - 1 || 1);
  return values
    .map((v, i) => {
      const y = CHART_HEIGHT - (v / max) * (CHART_HEIGHT - 20) - 10;
      return `${i === 0 ? "M" : "L"}${(i * stepX).toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function delta(current: number, previous: number | null) {
  if (previous === null || previous === 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { text: `${pct >= 0 ? "+" : "−"}${Math.abs(pct)}%`, positive: pct >= 0 };
}

export function AnalyticsView({ data }: { data: AnalyticsData }) {
  const [range, setRange] = useState<Range>("30d");
  const [now] = useState(() => Date.now());

  const view = useMemo(() => {
    const ms = (s: string) => new Date(s).getTime();
    const earliest = Math.min(
      now - 30 * DAY,
      ...[...data.sales, ...data.commissions, ...data.likes, ...data.comments].map((e) => ms(e.at))
    );
    const start = range === "all" ? earliest : now - RANGE_DAYS[range] * DAY;
    const length = now - start;
    const prevStart = range === "all" ? null : start - length;

    const inRange = <T extends { at: string }>(list: T[], from: number, to: number) =>
      list.filter((e) => ms(e.at) > from && ms(e.at) <= to);
    const sum = (list: { total: number }[]) => list.reduce((n, e) => n + e.total, 0);
    const soldCount = (list: AnalyticsData["sales"]) => list.reduce((n, s) => n + s.items.length, 0);

    const sales = inRange(data.sales, start, now);
    const commissions = inRange(data.commissions, start, now);
    const likes = inRange(data.likes, start, now);
    const comments = inRange(data.comments, start, now);
    const revenue = sum(sales) + sum(commissions);

    const prev =
      prevStart === null
        ? null
        : {
            likes: inRange(data.likes, prevStart, start).length,
            comments: inRange(data.comments, prevStart, start).length,
            sold: soldCount(inRange(data.sales, prevStart, start)),
            revenue: sum(inRange(data.sales, prevStart, start)) + sum(inRange(data.commissions, prevStart, start)),
          };

    const stats = [
      { label: "Likes", value: String(likes.length), delta: delta(likes.length, prev?.likes ?? null) },
      { label: "Comments", value: String(comments.length), delta: delta(comments.length, prev?.comments ?? null) },
      { label: "Works sold", value: String(soldCount(sales)), delta: delta(soldCount(sales), prev?.sold ?? null) },
      { label: "Revenue", value: formatNairaShort(revenue), delta: delta(revenue, prev?.revenue ?? null), highlight: true },
    ];

    const buckets = range === "7d" ? 7 : 6;
    const size = length / buckets;
    const bucketOf = (t: number) => Math.min(buckets - 1, Math.max(0, Math.floor((t - start) / size)));
    const salesSeries = Array<number>(buckets).fill(0);
    const commissionSeries = Array<number>(buckets).fill(0);
    for (const s of sales) salesSeries[bucketOf(ms(s.at))] += s.total;
    for (const k of commissions) commissionSeries[bucketOf(ms(k.at))] += k.total;
    const labels = Array.from({ length: buckets }, (_, i) => dayLabel(start + size * (i + 1)));

    const perWork = new Map<string, { likes: number; comments: number; revenue: number }>();
    const entry = (id: string) => {
      let e = perWork.get(id);
      if (!e) perWork.set(id, (e = { likes: 0, comments: 0, revenue: 0 }));
      return e;
    };
    for (const l of likes) entry(l.workId).likes++;
    for (const c of comments) entry(c.workId).comments++;
    for (const s of sales) for (const i of s.items) if (i.workId) entry(i.workId).revenue += i.price;
    const works = new Map(data.works.map((w) => [w.id, w]));
    const topWorks = [...perWork.entries()]
      .filter(([id]) => works.has(id))
      .map(([id, e]) => ({ ...works.get(id)!, ...e }))
      .sort((a, b) => b.revenue - a.revenue || b.likes - a.likes || b.comments - a.comments)
      .slice(0, 5);

    return {
      start,
      stats,
      labels,
      salesSeries,
      commissionSeries,
      topWorks,
      sales,
      salesTotal: sum(sales),
      commissionTotal: sum(commissions),
    };
  }, [data, range, now]);

  const max = Math.max(...view.salesSeries, ...view.commissionSeries, 1);
  const salesPath = buildPath(view.salesSeries, max);
  const commissionsPath = buildPath(view.commissionSeries, max);
  const areaPath = `${salesPath} L${CHART_WIDTH},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`;
  const hasRevenue = view.salesTotal + view.commissionTotal > 0;
  const rangeInfo = RANGES.find((r) => r.key === range)!;

  const report: ReportData = {
    rangeLabel: rangeInfo.long,
    fileSuffix: `${dayLabel(view.start)}-${dayLabel(now)}`.replace(/\s+/g, ""),
    overview: view.stats.map((s) => [s.label, s.value]),
    revenue: [
      ["Sales", formatNaira(view.salesTotal)],
      ["Commissions", formatNaira(view.commissionTotal)],
    ],
    topWorks: view.topWorks.map((w) => [w.title, `${formatNaira(w.revenue)}, ${w.likes} likes, ${w.comments} comments`]),
    transactions: view.sales.map((s) => [
      `${s.number} (${new Date(s.at).toLocaleDateString("en-GB")})`,
      `${s.buyer}: ${s.items.map((i) => i.title).join(", ")}, ${formatNaira(s.total)}`,
    ]),
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-extrabold text-foreground sm:text-3xl">Analytics</h1>
        <div className="flex items-center gap-3">
          <div className="flex overflow-hidden rounded-lg border border-border-subtle">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                aria-pressed={range === r.key}
                className={cn(
                  "px-3.5 py-2 text-xs font-bold transition-colors",
                  range === r.key ? "bg-accent text-white" : "bg-surface text-foreground-muted hover:text-foreground"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <ExportReportModal report={report} />
        </div>
      </div>

      {/* Stat strip */}
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {view.stats.map((s) => (
          <div
            key={s.label}
            className={cn("rounded-2xl border p-4", s.highlight ? "border-accent bg-accent/10" : "border-border-subtle bg-surface")}
          >
            <p className={cn("mb-2 text-xs font-semibold", s.highlight ? "text-accent" : "text-foreground-subtle")}>{s.label}</p>
            <div className="flex items-baseline gap-2">
              <span className={cn("font-heading text-2xl font-extrabold", s.highlight ? "text-accent" : "text-foreground")}>
                {s.value}
              </span>
              {s.delta && (
                <span
                  className={cn("text-xs font-bold", s.delta.positive ? "text-emerald-400" : "text-rose-400")}
                  title="Compared with the period before"
                >
                  {s.delta.text}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-5">
          {/* Revenue chart */}
          <div className="rounded-2xl border border-border-subtle bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-heading text-base font-bold text-foreground">Revenue over time</p>
              <div className="flex gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-foreground-muted">
                  <span className="h-2 w-2 rounded-sm bg-accent" />
                  Sales
                </span>
                <span className="flex items-center gap-1.5 text-foreground-subtle">
                  <span className="h-2 w-2 rounded-sm bg-border" />
                  Commissions
                </span>
              </div>
            </div>
            {hasRevenue ? (
              <>
                <svg
                  viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                  width="100%"
                  height="160"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Sales ${formatNaira(view.salesTotal)} and commissions ${formatNaira(view.commissionTotal)}, ${rangeInfo.long.toLowerCase()}`}
                >
                  {[20, 60, 100, 140].map((y) => (
                    <line key={y} x1="0" y1={y} x2={CHART_WIDTH} y2={y} className="stroke-border-subtle" strokeWidth="1" />
                  ))}
                  <path d={areaPath} className="fill-accent/10" />
                  <path d={commissionsPath} fill="none" className="stroke-border" strokeWidth="2" strokeDasharray="4 4" />
                  <path d={salesPath} fill="none" className="stroke-accent" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div className="mt-1.5 flex justify-between text-[11px] font-medium text-foreground-subtle">
                  {view.labels.map((l, i) => (
                    <span key={i}>{l}</span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-foreground-muted">
                  Sales {formatNaira(view.salesTotal)} · Commissions {formatNaira(view.commissionTotal)}
                </p>
              </>
            ) : (
              <p className="py-10 text-center text-sm text-foreground-muted">
                No paid sales or completed commissions in this period.
              </p>
            )}
          </div>

          {/* Top performing works */}
          <div className="rounded-2xl border border-border-subtle bg-surface p-5">
            <p className="mb-4 font-heading text-base font-bold text-foreground">Top performing works</p>
            {view.topWorks.length === 0 ? (
              <p className="text-sm text-foreground-muted">
                No likes, comments or sales on your works in this period.{" "}
                <Link href="/dashboard/portfolio" className="font-semibold text-accent hover:underline">
                  Go to your portfolio
                </Link>
              </p>
            ) : (
              <div className="flex flex-col">
                {view.topWorks.map((w, i) => (
                  <Link
                    key={w.id}
                    href={`/works/${w.id}`}
                    className={cn(
                      "flex items-center gap-3.5 py-2.5 hover:opacity-90",
                      i !== view.topWorks.length - 1 && "border-b border-border-subtle"
                    )}
                  >
                    <div className="relative h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg bg-surface-overlay">
                      <Image src={w.image} alt="" fill sizes="44px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-sm font-bold text-foreground">{w.title}</p>
                      <p className="text-xs font-medium text-foreground-subtle">
                        {w.likes} like{w.likes === 1 ? "" : "s"} · {w.comments} comment{w.comments === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="flex-shrink-0 font-heading text-sm font-extrabold text-accent">
                      {w.revenue ? formatNairaShort(w.revenue) : "—"}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {/* Commissions */}
          <div className="rounded-2xl border border-border-subtle bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-heading text-base font-bold text-foreground">Commissions</p>
              <Link href="/dashboard/commissions" className="text-xs font-medium text-accent hover:underline">
                Open
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              {[
                { label: "Waiting on you or them", value: data.commissionCounts.requested },
                { label: "In progress", value: data.commissionCounts.active },
                { label: "Completed", value: data.commissionCounts.completed },
              ].map((c) => (
                <div key={c.label} className="rounded-xl bg-surface-raised p-3">
                  <p className="font-heading text-xl font-bold text-foreground">{c.value}</p>
                  <p className="mt-1 text-[11px] leading-tight text-foreground-muted">{c.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Recent sales */}
          <div className="rounded-2xl border border-border-subtle bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-heading text-base font-bold text-foreground">Recent sales</p>
              <Link href="/dashboard/sales" className="text-xs font-medium text-accent hover:underline">
                All sales
              </Link>
            </div>
            {view.sales.length === 0 ? (
              <p className="text-sm text-foreground-muted">No paid orders in this period.</p>
            ) : (
              <ul className="flex flex-col gap-2.5 text-sm">
                {view.sales.slice(0, 5).map((s) => (
                  <li key={s.number} className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-foreground">{s.buyer}</span>
                      <span className="block text-xs text-foreground-subtle">
                        {s.number} · {dayLabel(new Date(s.at).getTime())}
                      </span>
                    </span>
                    <span className="flex-shrink-0 font-heading font-bold text-foreground">{formatNairaShort(s.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="rounded-2xl border border-border-subtle bg-surface p-4 text-xs leading-relaxed text-foreground-muted">
            Revenue counts orders once you&apos;ve confirmed payment, and commissions once they&apos;re completed. Profile
            views and visitor locations aren&apos;t counted yet.
          </p>
        </div>
      </div>
    </div>
  );
}
