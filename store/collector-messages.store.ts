import { createMessagesStore, type Thread } from "./messages.store";

const seedThreads: Thread[] = [
  {
    id: "tunde",
    name: "Tunde Adeyemi",
    initials: "TA",
    isOnline: true,
    timeLabel: "3:40 PM",
    preview: "Edition 5 is yours if you want it — I'll hold it until Friday.",
    previewIsMine: false,
    unreadCount: 1,
    messages: [
      {
        id: "m1",
        from: "me",
        text: "Hi Tunde, is Harmattan Dusk still available as a limited print? The original sold before I could reach you.",
        timeLabel: "3:12 PM",
      },
      {
        id: "m2",
        from: "them",
        sharedArtwork: { title: "Harmattan Dusk", subtitle: "Limited print · Edition 5 of 20" },
        timeLabel: "3:38 PM",
      },
      {
        id: "m3",
        from: "them",
        text: "Edition 5 is yours if you want it — I'll hold it until Friday.",
        timeLabel: "3:40 PM",
      },
    ],
  },
  {
    id: "ngozi",
    name: "Ngozi Eze",
    initials: "NE",
    isOnline: false,
    timeLabel: "Yesterday",
    preview: "You: Thank you, it arrived safely and it's stunning.",
    previewIsMine: true,
    unreadCount: 0,
    messages: [
      {
        id: "m1",
        from: "them",
        text: "Reclaimed Throne left the studio this morning. Tracking is in your order page.",
        timeLabel: "Mon",
      },
      {
        id: "m2",
        from: "me",
        text: "Thank you, it arrived safely and it's stunning.",
        timeLabel: "Yesterday",
        readLabel: "Read yesterday",
      },
    ],
  },
  {
    id: "wanjiru",
    name: "Wanjiru Kamau",
    initials: "WK",
    isOnline: true,
    timeLabel: "Mon",
    preview: "I've sent the sketch for the beadwork panel — let me know what you think.",
    previewIsMine: false,
    unreadCount: 1,
    messages: [
      {
        id: "m1",
        from: "me",
        text: "Could the panel lean more indigo than red? It will hang beside a window.",
        timeLabel: "Sun",
      },
      {
        id: "m2",
        from: "them",
        text: "I've sent the sketch for the beadwork panel — let me know what you think.",
        timeLabel: "Mon",
      },
    ],
  },
  {
    id: "support",
    name: "ArtSpace Support",
    initials: "AS",
    isOnline: true,
    timeLabel: "Jul 2",
    preview: "Your payment for Clay & Fire is held in escrow until you confirm delivery.",
    previewIsMine: false,
    unreadCount: 0,
    messages: [
      {
        id: "m1",
        from: "them",
        text: "Your payment for Clay & Fire is held in escrow until you confirm delivery.",
        timeLabel: "Jul 2",
      },
    ],
  },
];

/** The collector's inbox, kept apart from the artist's. */
export const useCollectorMessagesStore = createMessagesStore("artspace-collector-messages", seedThreads);
