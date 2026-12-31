// What goes wrong on the server, sorted for the daily report. No server code in here.

/** The daily check runs at 8 in the morning in California. Before that it's still yesterday's. */
export function checkDay(now: Date): string {
  return new Date(now.getTime() - 8 * 3_600_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
}

/** One name for the same problem, however often it comes: no numbers, ids or addresses. Null for what isn't one. */
export function problemName(args: unknown[]): string | null {
  const said = args.map((a) => (a instanceof Error ? a.message : typeof a === "string" || typeof a === "number" ? String(a) : "")).filter(Boolean).join(" ");
  // Its attachments step has a fallback of its own, so this one is no problem.
  if (said.startsWith("[email-js] upload skipped")) return null;
  // They stopped our emails themselves, or their address doesn't exist. Everybody else still gets theirs.
  if (said.includes("recipient_suppressed")) return null;
  const ours = /^\[[\w-]+\]/.test(said) || args[0] instanceof Error;
  if (!ours) return null;
  return said.replace(/\s+/g, " ").replace(/\S+@\S+/g, "…").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "…").replace(/\d+/g, (n) => (/^[45]\d\d$/.test(n) ? n : "…")).slice(0, 180);
}

/** The AI is slow or busy now and then, and so is a phone's connection. Only many in a day mean that it's broken. */
const NOW_AND_THEN = /^\[(wizard|pictures|help|new|npcs|gatekeeper|terms-again)\]/;
export const worthTelling = (p: { name: string; times: number }): boolean => p.times >= (NOW_AND_THEN.test(p.name) ? 5 : 1);

export const problemLine = (p: { name: string; times: number }): string => `${p.name}${p.times > 1 ? ` (${p.times} times)` : ""}`;
