/** Username rules, shared by the browser (for instant feedback) and the server (which decides). */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;

const RESERVED = new Set([
  "admin", "administrator", "artspace", "api", "app", "collector", "collectors", "artist", "artists",
  "dashboard", "discover", "drops", "events", "explore", "help", "login", "logout", "me", "messages",
  "moderator", "onboarding", "privacy", "root", "settings", "sign-in", "signin", "signup", "staff",
  "support", "system", "terms", "u", "user", "users", "www",
]);

/** Lowercases and trims what someone typed, and drops a leading @. */
export function normalizeUsername(input: string) {
  return input.trim().replace(/^@/, "").toLowerCase();
}

/** Returns why a (normalized) username can't be used, or null if it's fine. */
export function usernameProblem(name: string): string | null {
  if (name.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`;
  if (name.length > USERNAME_MAX) return `Use ${USERNAME_MAX} characters or fewer.`;
  if (!/^[a-z0-9_.]+$/.test(name)) return "Use only letters, numbers, underscores and dots.";
  if (name.startsWith(".") || name.endsWith(".")) return "A username can't start or end with a dot.";
  if (name.includes("..")) return "A username can't have two dots in a row.";
  if (RESERVED.has(name)) return "That username is reserved.";
  return null;
}
