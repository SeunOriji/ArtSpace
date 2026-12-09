import { create } from "zustand";
import { persist } from "zustand/middleware";
import { formatNaira } from "@/lib/utils";
import {
  advanceCommission,
  declineRequest,
  getMyCommissions,
  saveCommissionSettings,
  sendQuote as sendQuoteOnServer,
  type CommissionRecord,
} from "@/app/actions/commissions";

export type CommissionRequestStatus = "new" | "quoted" | "declined";

export interface QuoteMilestone {
  id: string;
  label: string;
  amount: number;
}

export interface CommissionQuote {
  title: string;
  totalPrice: number;
  deliveryDate: string;
  depositPercent: number;
  milestones: QuoteMilestone[];
  revisionsIncluded: number;
  sketchStageLabel: string;
  noteToBuyer: string;
}

export interface CommissionRequest {
  id: string;
  clientName: string;
  clientUsername: string;
  clientInitials: string;
  budgetLabel: string;
  timeLabel: string;
  title: string;
  message: string;
  neededByLabel: string;
  status: CommissionRequestStatus;
  quote?: CommissionQuote;
}

export type MilestoneStatus = "done" | "current" | "upcoming";

export interface CommissionMilestone {
  id: string;
  label: string;
  detail: string;
  status: MilestoneStatus;
  /** Set when it's the artist's turn to move this step on. */
  actionLabel?: string;
}

export interface ActiveCommission {
  id: string;
  stage: number;
  title: string;
  clientName: string;
  clientUsername: string;
  clientInitials: string;
  price: number;
  depositAmount: number;
  depositConfirmed: boolean;
  dueLabel: string;
  healthLabel: string;
  milestones: CommissionMilestone[];
}

export interface CompletedCommission {
  id: string;
  title: string;
  clientName: string;
  price: number;
  completedLabel: string;
}

export interface PricingTier {
  id: string;
  label: string;
  sizeLabel: string;
  fromPrice: number;
}

export const COMMISSION_TYPES = ["Portraits", "Abstract", "Landscapes", "Murals", "Digital", "NSFW"] as const;
export const TURNAROUND_OPTIONS = ["1–2 weeks", "2–4 weeks", "4–6 weeks", "6–8 weeks", "8–12 weeks"] as const;
export const DEPOSIT_OPTIONS = [20, 30, 50] as const;

export interface CommissionSettings {
  isOpen: boolean;
  tiers: PricingTier[];
  depositPercent: number;
  turnaroundLabel: string;
  acceptedTypes: Record<string, boolean>;
  maxSlots: number;
  requireBrief: boolean;
  termsText: string;
}

/** What an artist starts with before they change anything. */
export const DEFAULT_COMMISSION_SETTINGS: CommissionSettings = {
  isOpen: true,
  tiers: [
    { id: "tier-1", label: "Small", sizeLabel: "Up to 60×60cm", fromPrice: 250_000 },
    { id: "tier-2", label: "Medium", sizeLabel: "Up to 100×120cm", fromPrice: 550_000 },
    { id: "tier-3", label: "Large", sizeLabel: "120cm and above", fromPrice: 1_000_000 },
  ],
  depositPercent: 30,
  turnaroundLabel: "4–6 weeks",
  acceptedTypes: {
    Portraits: true,
    Abstract: true,
    Landscapes: true,
    Murals: false,
    Digital: false,
    NSFW: false,
  },
  maxSlots: 4,
  requireBrief: true,
  termsText:
    "One round of revisions is included at the sketch stage. Deposits are non-refundable once the sketch is approved.",
};

export function budgetLabel(min: number | null, max: number | null) {
  if (min && max) return min === max ? formatNaira(min) : `${formatNaira(min)} – ${formatNaira(max)}`;
  if (min) return `From ${formatNaira(min)}`;
  if (max) return `Up to ${formatNaira(max)}`;
  return "Open";
}

export function dateLabel(isoOrDate: string) {
  const d = new Date(isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function agoLabel(iso: string, now = Date.now()) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return `on ${dateLabel(iso)}`;
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

function quoteFromRecord(c: CommissionRecord): CommissionQuote | undefined {
  const q = c.quote;
  if (!q) return undefined;
  return {
    title: q.title,
    totalPrice: q.total,
    deliveryDate: q.deliveryDate,
    depositPercent: q.depositPercent,
    milestones: q.milestones.map((m, i) => ({ id: `ms-${i}`, label: m.label, amount: m.amount })),
    revisionsIncluded: q.revisionsIncluded,
    sketchStageLabel: q.sketchStageLabel ?? "",
    noteToBuyer: q.note,
  };
}

/** The four steps of an active commission, from the artist's side. */
function artistMilestones(c: CommissionRecord): CommissionMilestone[] {
  const q = c.quote!;
  const deposit = Math.round((q.total * q.depositPercent) / 100);
  const buyer = c.collector.name.split(" ")[0];
  const steps: Omit<CommissionMilestone, "status">[] = [
    {
      id: "deposit",
      label: "Deposit received",
      detail: `${formatNaira(deposit)} (${q.depositPercent}%). Confirm once it reaches you.`,
      actionLabel: "Confirm deposit received",
    },
    { id: "sketch", label: "Sketch approved", detail: `Share your sketch with ${buyer} in Messages; they approve it here.` },
    { id: "making", label: "Work in progress", detail: `Keep ${buyer} updated in Messages.`, actionLabel: "Mark as finished" },
    {
      id: "delivery",
      label: "Final delivery and approval",
      detail: `${buyer} approves the finished work, and the remaining ${formatNaira(q.total - deposit)} is due.`,
    },
  ];
  return steps.map((s, i) => ({
    ...s,
    status: i < c.stage ? "done" : i === c.stage ? "current" : "upcoming",
    actionLabel: i === c.stage ? s.actionLabel : undefined,
  }));
}

function toRequest(c: CommissionRecord): CommissionRequest {
  return {
    id: c.id,
    clientName: c.collector.name,
    clientUsername: c.collector.username,
    clientInitials: initials(c.collector.name),
    budgetLabel: budgetLabel(c.budgetMin, c.budgetMax),
    timeLabel: `Requested ${agoLabel(c.createdAt)}`,
    title: c.title,
    message: c.brief,
    neededByLabel: c.neededBy ? dateLabel(c.neededBy) : "",
    status: c.status === "requested" ? "new" : c.status === "quoted" ? "quoted" : "declined",
    quote: quoteFromRecord(c),
  };
}

function toActive(c: CommissionRecord): ActiveCommission {
  const q = c.quote!;
  return {
    id: c.id,
    stage: c.stage,
    title: q.title || c.title,
    clientName: c.collector.name,
    clientUsername: c.collector.username,
    clientInitials: initials(c.collector.name),
    price: q.total,
    depositAmount: Math.round((q.total * q.depositPercent) / 100),
    depositConfirmed: c.stage > 0,
    dueLabel: q.deliveryDate ? `Due ${dateLabel(q.deliveryDate)}` : "",
    healthLabel: q.deliveryDate && new Date(`${q.deliveryDate}T23:59:59`) < new Date() ? "Overdue" : "On track",
    milestones: artistMilestones(c),
  };
}

interface CommissionsState {
  requests: CommissionRequest[];
  active: ActiveCommission[];
  completed: CompletedCommission[];
  settings: CommissionSettings;
  loaded: boolean;
  /** Unsent quotes, by request id. Kept in this browser. */
  quoteDrafts: Record<string, CommissionQuote>;
  load: () => Promise<void>;
  saveQuoteDraft: (id: string, quote: CommissionQuote) => void;
  /** Resolves to an error to show, or null. */
  sendQuote: (id: string, quote: CommissionQuote) => Promise<string | null>;
  decline: (id: string) => Promise<string | null>;
  advanceMilestone: (commissionId: string) => Promise<string | null>;
  updateSettings: (settings: CommissionSettings) => Promise<string | null>;
  newRequestsCount: () => number;
  reset: () => void;
}

const failed = (e: unknown) => (e instanceof Error ? "Something went wrong. Check your connection." : String(e));

export const useCommissionsStore = create<CommissionsState>()(
  persist(
    (set, get) => {
      async function run(task: () => Promise<{ ok: true } | { ok: false; error: string }>) {
        try {
          const result = await task();
          if (!result.ok) return result.error;
          await get().load();
          return null;
        } catch (e) {
          return failed(e);
        }
      }

      return {
        requests: [],
        active: [],
        completed: [],
        settings: DEFAULT_COMMISSION_SETTINGS,
        loaded: false,
        quoteDrafts: {},

        load: async () => {
          const { asArtist, settings } = await getMyCommissions();
          set({
            requests: asArtist.filter((c) => c.status === "requested" || c.status === "quoted").map(toRequest),
            active: asArtist.filter((c) => c.status === "active").map(toActive),
            completed: asArtist
              .filter((c) => c.status === "completed")
              .map((c) => ({
                id: c.id,
                title: c.quote?.title || c.title,
                clientName: c.collector.name,
                price: c.quote?.total ?? 0,
                completedLabel: c.completedAt ? dateLabel(c.completedAt) : "",
              })),
            settings: settings ?? DEFAULT_COMMISSION_SETTINGS,
            loaded: true,
          });
        },

        saveQuoteDraft: (id, quote) => set((s) => ({ quoteDrafts: { ...s.quoteDrafts, [id]: quote } })),

        sendQuote: async (id, quote) => {
          const error = await run(() =>
            sendQuoteOnServer(id, {
              title: quote.title,
              total: quote.totalPrice,
              depositPercent: quote.depositPercent,
              deliveryDate: quote.deliveryDate,
              revisionsIncluded: quote.revisionsIncluded,
              note: quote.noteToBuyer,
              sketchStageLabel: quote.sketchStageLabel,
              milestones: quote.milestones.map((m) => ({ label: m.label, amount: m.amount })),
            })
          );
          if (!error)
            set((s) => {
              const quoteDrafts = { ...s.quoteDrafts };
              delete quoteDrafts[id];
              return { quoteDrafts };
            });
          return error;
        },

        decline: (id) => run(() => declineRequest(id)),

        advanceMilestone: (commissionId) => {
          const c = get().active.find((a) => a.id === commissionId);
          if (!c) return Promise.resolve("That commission can't be found.");
          return run(() => advanceCommission(commissionId, c.stage));
        },

        updateSettings: async (settings) => {
          const before = get().settings;
          set({ settings });
          try {
            const result = await saveCommissionSettings(settings);
            if (result.ok) return null;
            set({ settings: before });
            return result.error;
          } catch (e) {
            set({ settings: before });
            return failed(e);
          }
        },

        newRequestsCount: () => get().requests.filter((r) => r.status === "new").length,
        reset: () =>
          set({ requests: [], active: [], completed: [], settings: DEFAULT_COMMISSION_SETTINGS, loaded: false, quoteDrafts: {} }),
      };
    },
    // Only unsent quote drafts stay in the browser; everything else comes from the server.
    { name: "artspace-commissions", skipHydration: true, partialize: (s) => ({ quoteDrafts: s.quoteDrafts }) }
  )
);
