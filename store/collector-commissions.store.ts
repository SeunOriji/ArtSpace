import { create } from "zustand";
import { formatNaira } from "@/lib/utils";
import {
  advanceCommission,
  getMyCommissions,
  respondToQuote,
  withdrawRequest as withdrawOnServer,
  type CommissionRecord,
} from "@/app/actions/commissions";
import { agoLabel, budgetLabel, dateLabel } from "@/store/commissions.store";

export type CollectorCommissionStatus =
  | "awaiting-quote"
  | "quote-received"
  | "active"
  | "completed"
  | "declined"
  | "withdrawn";

export interface ReceivedQuote {
  total: number;
  depositPercent: number;
  deliveryLabel: string;
  revisionsIncluded: number;
  note: string;
}

export interface CommissionStage {
  id: string;
  label: string;
  detail: string;
  status: "done" | "current" | "upcoming";
  /** Set when the collector must act to move past this stage; otherwise the artist does. */
  collectorAction?: string;
}

export interface CollectorCommission {
  id: string;
  stage: number;
  artist: string;
  artistUsername: string;
  artistInitials: string;
  title: string;
  brief: string;
  budgetLabel: string;
  requestedLabel: string;
  status: CollectorCommissionStatus;
  quote?: ReceivedQuote;
  stages?: CommissionStage[];
  completedLabel?: string;
}

/** The four steps of an active commission, from the collector's side. */
function stagesFor(c: CommissionRecord): CommissionStage[] {
  const q = c.quote!;
  const artist = c.artist.name.split(" ")[0];
  const deposit = Math.round((q.total * q.depositPercent) / 100);
  const steps: Omit<CommissionStage, "status">[] = [
    {
      id: "deposit",
      label: "Deposit",
      detail: `Send ${artist} the ${formatNaira(deposit)} deposit as you've agreed in Messages. ${artist} confirms it here once it arrives.`,
    },
    {
      id: "sketch",
      label: "Approve the sketch",
      detail: `${artist} shares a sketch in Messages; ${q.revisionsIncluded} round${q.revisionsIncluded === 1 ? "" : "s"} of changes included.`,
      collectorAction: "Approve sketch",
    },
    { id: "making", label: "Work in progress", detail: `${artist} is making the piece and will post updates.` },
    {
      id: "delivery",
      label: "Delivery",
      detail: `Approve the finished work once you have it. The remaining ${formatNaira(q.total - deposit)} is due then.`,
      collectorAction: "Approve finished work",
    },
  ];
  return steps.map((s, i) => ({
    ...s,
    status: i < c.stage ? "done" : i === c.stage ? "current" : "upcoming",
    collectorAction: i === c.stage ? s.collectorAction : undefined,
  }));
}

const STATUS: Record<CommissionRecord["status"], CollectorCommissionStatus> = {
  requested: "awaiting-quote",
  quoted: "quote-received",
  active: "active",
  completed: "completed",
  declined: "declined",
  withdrawn: "withdrawn",
};

function toCommission(c: CommissionRecord): CollectorCommission {
  const name = c.artist.name;
  return {
    id: c.id,
    stage: c.stage,
    artist: name,
    artistUsername: c.artist.username,
    artistInitials: name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?",
    title: c.quote?.title || c.title,
    brief: c.brief,
    budgetLabel: budgetLabel(c.budgetMin, c.budgetMax),
    requestedLabel: `Requested ${agoLabel(c.createdAt)}`,
    status: STATUS[c.status],
    quote: c.quote
      ? {
          total: c.quote.total,
          depositPercent: c.quote.depositPercent,
          deliveryLabel: c.quote.deliveryDate ? dateLabel(c.quote.deliveryDate) : "",
          revisionsIncluded: c.quote.revisionsIncluded,
          note: c.quote.note,
        }
      : undefined,
    stages: c.status === "active" && c.quote ? stagesFor(c) : undefined,
    completedLabel: c.completedAt ? dateLabel(c.completedAt) : undefined,
  };
}

interface CollectorCommissionsState {
  commissions: CollectorCommission[];
  loaded: boolean;
  load: () => Promise<void>;
  /** Each resolves to an error to show, or null. */
  acceptQuote: (id: string) => Promise<string | null>;
  declineQuote: (id: string) => Promise<string | null>;
  withdrawRequest: (id: string) => Promise<string | null>;
  approveStage: (id: string) => Promise<string | null>;
  clear: () => void;
}

export const useCollectorCommissionsStore = create<CollectorCommissionsState>()((set, get) => {
  async function run(task: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    try {
      const result = await task();
      if (!result.ok) return result.error;
      await get().load();
      return null;
    } catch {
      return "Something went wrong. Check your connection.";
    }
  }

  return {
    commissions: [],
    loaded: false,
    load: async () => {
      const { asCollector } = await getMyCommissions();
      set({ commissions: asCollector.map(toCommission), loaded: true });
    },
    acceptQuote: (id) => run(() => respondToQuote(id, true)),
    declineQuote: (id) => run(() => respondToQuote(id, false)),
    withdrawRequest: (id) => run(() => withdrawOnServer(id)),
    approveStage: (id) => {
      const c = get().commissions.find((x) => x.id === id);
      if (!c) return Promise.resolve("That commission can't be found.");
      return run(() => advanceCommission(id, c.stage));
    },
    clear: () => set({ commissions: [], loaded: false }),
  };
});
