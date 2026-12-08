import { create } from "zustand";
import { persist } from "zustand/middleware";
import { formatNaira } from "@/lib/utils";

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
  artist: string;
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

/** The four stages every commission goes through once the deposit is paid. */
function stagesFor(quote: ReceivedQuote, artist: string): CommissionStage[] {
  const deposit = Math.round((quote.total * quote.depositPercent) / 100);
  return [
    { id: "deposit", label: "Deposit paid", detail: `${formatNaira(deposit)} held in escrow`, status: "done" },
    {
      id: "sketch",
      label: "Approve the sketch",
      detail: `${artist} shares a sketch; ${quote.revisionsIncluded} round${quote.revisionsIncluded === 1 ? "" : "s"} of changes included.`,
      status: "current",
      collectorAction: "Approve sketch",
    },
    { id: "making", label: "Work in progress", detail: `${artist} is making the piece and will post updates.`, status: "upcoming" },
    {
      id: "delivery",
      label: "Delivery and payout",
      detail: `The remaining ${formatNaira(quote.total - deposit)} is released when you approve the finished work.`,
      status: "upcoming",
      collectorAction: "Approve and release payment",
    },
  ];
}

const wanjiruQuote: ReceivedQuote = {
  total: 480_000,
  depositPercent: 30,
  deliveryLabel: "Sep 20",
  revisionsIncluded: 2,
  note: "Glass beads on hand-dyed indigo cotton, 90×60cm, ready to hang.",
};

const seed: CollectorCommission[] = [
  {
    id: "cc-bola",
    artist: "Bola Taiwo",
    artistInitials: "BT",
    title: "Bronze figure for an entrance hall",
    brief: "A standing figure in the spirit of Night Masquerade, about 120cm tall, to greet guests at the door.",
    budgetLabel: "₦800,000 – ₦1,000,000",
    requestedLabel: "Requested Jul 8",
    status: "quote-received",
    quote: {
      total: 950_000,
      depositPercent: 30,
      deliveryLabel: "Oct 30",
      revisionsIncluded: 1,
      note: "Lost-wax bronze with a raffia collar. Casting takes about six weeks after the sketch is approved.",
    },
  },
  {
    id: "cc-wanjiru",
    artist: "Wanjiru Kamau",
    artistInitials: "WK",
    title: "Indigo beadwork panel",
    brief: "A beadwork panel leaning indigo rather than red, to hang beside a window.",
    budgetLabel: "₦400,000 – ₦500,000",
    requestedLabel: "Started Jun 30",
    status: "active",
    quote: wanjiruQuote,
    stages: stagesFor(wanjiruQuote, "Wanjiru"),
  },
  {
    id: "cc-amara",
    artist: "Amara Okonkwo",
    artistInitials: "AO",
    title: "Large mixed-media piece, cooler tones",
    brief: "Something like Harmattan Dusk but in cooler tones, around 120×150cm, needed before December.",
    budgetLabel: "₦800,000 – ₦1,200,000",
    requestedLabel: "Requested 3 hours ago",
    status: "awaiting-quote",
  },
  {
    id: "cc-femi",
    artist: "Femi Ojo",
    artistInitials: "FO",
    title: "Lagos Skyline",
    brief: "The Lagos skyline from Third Mainland Bridge at dusk.",
    budgetLabel: "₦400,000 – ₦500,000",
    requestedLabel: "Started Jan 12",
    status: "completed",
    quote: { total: 460_000, depositPercent: 30, deliveryLabel: "Mar 8", revisionsIncluded: 1, note: "" },
    completedLabel: "Mar 8",
  },
];

interface CollectorCommissionsState {
  commissions: CollectorCommission[];
  acceptQuote: (id: string) => void;
  declineQuote: (id: string) => void;
  withdrawRequest: (id: string) => void;
  approveStage: (id: string) => void;
  clear: () => void;
}

export const useCollectorCommissionsStore = create<CollectorCommissionsState>()(
  persist(
    (set) => {
      const update = (id: string, fn: (c: CollectorCommission) => CollectorCommission) =>
        set((s) => ({ commissions: s.commissions.map((c) => (c.id === id ? fn(c) : c)) }));

      return {
        commissions: seed,

        acceptQuote: (id) =>
          update(id, (c) =>
            c.status === "quote-received" && c.quote
              ? { ...c, status: "active", stages: stagesFor(c.quote, c.artist.split(" ")[0]) }
              : c
          ),

        declineQuote: (id) => update(id, (c) => (c.status === "quote-received" ? { ...c, status: "declined" } : c)),

        withdrawRequest: (id) => update(id, (c) => (c.status === "awaiting-quote" ? { ...c, status: "withdrawn" } : c)),

        approveStage: (id) =>
          update(id, (c) => {
            if (c.status !== "active" || !c.stages) return c;
            const i = c.stages.findIndex((st) => st.status === "current");
            if (i === -1 || !c.stages[i].collectorAction) return c;
            const stages = c.stages.map((st, j) =>
              j === i ? { ...st, status: "done" as const } : j === i + 1 ? { ...st, status: "current" as const } : st
            );
            const finished = i === stages.length - 1;
            return finished ? { ...c, stages, status: "completed", completedLabel: "Just now" } : { ...c, stages };
          }),

        clear: () => set({ commissions: [] }),
      };
    },
    { name: "artspace-collector-commissions", skipHydration: true }
  )
);
