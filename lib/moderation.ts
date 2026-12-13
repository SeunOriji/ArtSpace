/**
 * The rules from the Terms in one place, shared by the report form, the staff queue and the
 * enforcement code. Nothing here touches the database, so it's safe in client components.
 */

export type ReportKind = "work" | "comment" | "post" | "message" | "profile" | "copyright";

export type ReportCategory =
  | "threats"
  | "doxxing"
  | "intimate_images"
  | "sexual_coercion"
  | "stalking"
  | "child_safety"
  | "harassment"
  | "hate"
  | "impersonation"
  | "fraud"
  | "copyright"
  | "unmarked_mature"
  | "other";

export const CATEGORY_LABEL: Record<ReportCategory, string> = {
  threats: "Threats of harm",
  doxxing: "Sharing private information",
  intimate_images: "Intimate images shared without consent",
  sexual_coercion: "Sexual coercion",
  stalking: "Stalking or following",
  child_safety: "Child safety",
  harassment: "Harassment or abuse",
  hate: "Hate or discrimination",
  impersonation: "Impersonation",
  fraud: "Fraud, scams or fake work",
  copyright: "Copyright infringement",
  unmarked_mature: "Should be marked as Mature Content",
  other: "Something else",
};

/** What each category points to in the Terms, for the notice sent to the person. */
export const CATEGORY_TERMS: Record<ReportCategory, string> = {
  threats: "Section 4.3(a)",
  doxxing: "Section 4.3(f)",
  intimate_images: "Section 4.3(g)",
  sexual_coercion: "Section 4.3(d)",
  stalking: "Section 4.3(h)",
  child_safety: "Section 5.1",
  harassment: "Section 4",
  hate: "Section 4.3(e)",
  impersonation: "Section 3.2",
  fraud: "Section 13.3(h)",
  copyright: "Section 12",
  unmarked_mature: "Section 5.3",
  other: "Section 5",
};

/** Terms 4.7: first action within 12 hours for these. */
const URGENT: ReportCategory[] = ["threats", "doxxing", "intimate_images", "sexual_coercion", "stalking", "child_safety"];

export const isUrgent = (c: ReportCategory) => URGENT.includes(c);

/** Hours to the first response: 12 for the serious ones (4.7), 48 for copyright (12.7), 72 for the rest (4.7). */
export function responseHours(c: ReportCategory) {
  return isUrgent(c) ? 12 : c === "copyright" ? 48 : 72;
}

/** The categories someone can pick when reporting each kind of thing. */
export function categoriesFor(kind: ReportKind): ReportCategory[] {
  const common: ReportCategory[] = ["threats", "doxxing", "intimate_images", "harassment", "hate", "child_safety"];
  switch (kind) {
    case "work":
      return ["copyright", "impersonation", "fraud", "unmarked_mature", ...common, "other"];
    case "profile":
      return ["impersonation", "fraud", "stalking", ...common, "other"];
    case "message":
      return ["threats", "sexual_coercion", "stalking", "doxxing", "intimate_images", "harassment", "hate", "fraud", "child_safety", "other"];
    case "post":
      return [...common, "fraud", "unmarked_mature", "other"];
    default:
      return [...common, "fraud", "other"];
  }
}

/** "Due in 5 hours" or "2 hours overdue". */
export function dueLabel(due: Date, now = new Date()) {
  const hours = Math.round(Math.abs(due.getTime() - now.getTime()) / 36e5);
  const span = hours >= 48 ? `${Math.round(hours / 24)} days` : hours >= 1 ? `${hours} hour${hours === 1 ? "" : "s"}` : "under an hour";
  return due.getTime() < now.getTime() ? { text: `${span} overdue`, overdue: true } : { text: `Due in ${span}`, overdue: false };
}

export type AccountAction = "limited" | "suspended" | "removed";

/** Terms 13.4: first violation limits messaging and commenting for 7 days, second suspends for 30, third removes. */
export function conductStep(priorStrikes: number): { action: AccountAction; days: number | null } {
  if (priorStrikes <= 0) return { action: "limited", days: 7 };
  if (priorStrikes === 1) return { action: "suspended", days: 30 };
  return { action: "removed", days: null };
}

/** Terms 12.9: 3 valid copyright notices in 12 months and the account is removed. */
export const COPYRIGHT_STRIKES_TO_REMOVE = 3;

/** What confirming a violation will do, in words, given the person's strikes in the last 12 months. */
export function describeStep(category: ReportCategory, priorStrikes: number, canHide: boolean) {
  const hide = canHide ? "Hide the content. " : "";
  if (category === "unmarked_mature")
    return priorStrikes === 0
      ? "Mark it as Mature Content and send a written warning. The content stays up for people who opted in."
      : `Mark it as Mature Content. This is time ${priorStrikes + 1} in 12 months, so it counts as a violation under Terms 13.4.`;
  if (category === "copyright") {
    return priorStrikes + 1 >= COPYRIGHT_STRIKES_TO_REMOVE
      ? `${hide}This is valid copyright notice ${priorStrikes + 1} in 12 months, so the account is removed.`
      : `${hide}Counts as copyright notice ${priorStrikes + 1} of ${COPYRIGHT_STRIKES_TO_REMOVE}. The account stays open.`;
  }
  const step = conductStep(priorStrikes);
  if (step.action === "limited") return `${hide}Warn them and stop them commenting and messaging for 7 days.`;
  if (step.action === "suspended") return `${hide}Suspend the account for 30 days. Their work is hidden while it lasts.`;
  return `${hide}Remove the account for good.`;
}

export const APPEAL_DAYS = 14;
