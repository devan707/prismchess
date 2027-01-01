// Versions for Terms of Service and Privacy Policy. Bump these (ISO date)
// whenever the legal copy changes; the app uses them to track what each user
// has accepted and to prompt for re-consent on a future version bump.
export const TOS_VERSION = "2026-12-30";
export const PRIVACY_VERSION = "2026-12-28";
// The day the words on each page last changed. Later than the version when the change was too small to ask everybody again.
export const TOS_UPDATED = "2026-12-31";
export const PRIVACY_UPDATED = "2027-01-01";

/** Display label, e.g. "Terms v2026-06-19". */
export function legalVersionLabel(prefix: string, version: string): string {
  return `${prefix} v${version}`;
}

/** Reserved usernames — handles we never let real users claim, either because
 * they imply official status or are obvious profanity. Server-side enforced. */
export const RESERVED_USERNAMES = new Set<string>([
  // Official / role names
  "admin", "administrator", "root", "support", "help", "contact", "staff",
  "moderator", "mod", "system", "owner", "team",
  // Brand
  "prism", "prismchess", "prism_chess", "official",
  // The game's own characters
  "former_player", "blacksmith", "purple_jester", "jester", "gatekeeper", "npc",
  // Generic
  "anonymous", "anon", "guest", "user", "you", "me", "null", "undefined",
  // Routes / paths we use
  "auth", "login", "logout", "signup", "signin", "onboarding", "profile",
  "settings", "lobby", "play", "create", "make", "discover", "more", "forum", "terms",
  "privacy", "messages", "friends", "history", "multiplayer", "sandbox",
  "pieces", "api",
  // Obvious slurs / vulgarities (short non-exhaustive list)
  "fuck", "shit", "bitch", "cunt", "nigger", "faggot", "asshole",
]);

const RESERVED_SUBSTRINGS = ["nigger", "faggot", "kike", "tranny"];

export function isReservedUsername(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (RESERVED_USERNAMES.has(n)) return true;
  return RESERVED_SUBSTRINGS.some((s) => n.includes(s));
}
