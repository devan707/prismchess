/** Topics a message can also be posted in the forum about. The rest always stays private. */
const PUBLIC_TOPICS = ["bug", "idea", "other"];
export const canGoPublic = (topic: string) => PUBLIC_TOPICS.includes(topic);
/** Nearly always fine for others to read. "Something else" can be anything, so that one has to be read first. */
export const isOftenPublic = (topic: string) => topic === "bug" || topic === "idea";
/** A forum post that could be made of a message. The player sees it and can change it before it goes out. */
export interface ForumAsk { title: string; body: string }

/** Takes email addresses out of a text other people will read. */
export const blankEmails = (text: string) =>
  text.replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+/gu, "[email hidden]");

/** A first title for the forum, from the start of the message. They can change it. */
export function titleFrom(message: string): string {
  const first = blankEmails(message).trim().replace(/([.!?])\s[^]*$|\n[^]*$/, "$1").trim().replace(/\.$/, "");
  if (first.length <= 80) return first;
  const cut = first.slice(0, 80);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : 79)}…`;
}

/** Validation errors arrive as a JSON list, so show the first message in it. */
export function errorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  try {
    const first = JSON.parse(raw)?.[0]?.message;
    if (typeof first === "string") return first;
  } catch {
    /* a plain message */
  }
  return raw || "Couldn't send that. Please try again.";
}
