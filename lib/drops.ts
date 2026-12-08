import { collectorWorks, type CollectorWork } from "@/lib/collector-works";

const HOUR = 3_600_000;

export interface Drop {
  id: string;
  work: CollectorWork;
  /** Name of the release, e.g. a series or print run. */
  name: string;
  note: string;
  editionSize: number;
  /** Editions already bought (live drops only). */
  claimed: number;
  /** Time from page load until the drop opens; undefined once it's live. */
  opensInMs?: number;
  /** Collectors who asked to be told when it opens. */
  waiting: number;
}

function work(id: string): CollectorWork {
  const w = collectorWorks.find((x) => x.id === id);
  if (!w) throw new Error(`Unknown drop work: ${id}`);
  return w;
}

export const drops: Drop[] = [
  {
    id: "night-masquerade",
    work: work("nm"),
    name: "Night Masquerade series",
    note: "Ten bronze-and-raffia figures cast from one set of carved moulds, then broken up.",
    editionSize: 10,
    claimed: 0,
    opensInMs: (2 * 24 + 14) * HOUR + 36 * 60_000,
    waiting: 418,
  },
  {
    id: "harmattan-prints",
    work: work("hd"),
    name: "Harmattan Dusk prints",
    note: "Giclée on cotton rag, signed and numbered by the artist.",
    editionSize: 20,
    claimed: 5,
    waiting: 0,
  },
  {
    id: "lagos-dawn",
    work: work("ld"),
    name: "Lagos at Dawn",
    note: "Screen print in four colours, pulled by hand in Yaba.",
    editionSize: 50,
    claimed: 8,
    waiting: 0,
  },
  {
    id: "river-memory",
    work: work("rm"),
    name: "River Memory",
    note: "Archival photographs from the Ekulu river, printed at 60×90cm.",
    editionSize: 15,
    claimed: 0,
    opensInMs: (5 * 24 + 3) * HOUR,
    waiting: 126,
  },
  {
    id: "coastline-ochre",
    work: work("co"),
    name: "Coastline Ochre",
    note: "The first edition from Femi Ojo's Accra shoreline series.",
    editionSize: 10,
    claimed: 0,
    opensInMs: 9 * 24 * HOUR,
    waiting: 64,
  },
];
