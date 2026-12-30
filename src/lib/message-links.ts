/** Finds the web links in a message somebody typed. Anybody can write to
 *  anybody, so whatever looks odd stays plain text and can't be tapped. */

export type MessagePart =
  | { kind: "text"; text: string }
  /** `text` is the address as it was typed. `path` is set when it's a page of the game. */
  | { kind: "link"; text: string; href: string; path: string | null };

const OWN_HOSTS = new Set(["www.prismchess.app", "prismchess.app"]);
const PLAIN = /^[\x21-\x7e]+$/;

/** The punctuation after a link belongs to the sentence. A closing bracket does too, unless the link opened it. */
function withoutEnding(raw: string): string {
  let url = raw;
  for (;;) {
    const last = url.slice(-1);
    if (/[.,!?;:'"*_~>\]}]/.test(last)) url = url.slice(0, -1);
    else if (last === ")" && url.split(")").length > url.split("(").length) url = url.slice(0, -1);
    else return url;
  }
}

function linkFor(typed: string): Extract<MessagePart, { kind: "link" }> | null {
  // Letters that only look like others, or that turn the text around, could hide where it goes.
  if (!PLAIN.test(typed) || typed.includes("\\")) return null;
  let url: URL;
  try { url = new URL(typed); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  // "https://prismchess.app@elsewhere.com" goes to elsewhere.com.
  if (url.username || url.password || typed.slice(typed.indexOf("//") + 2).split(/[/?#]/)[0].includes("@")) return null;
  if (!url.hostname.includes(".") || /(^|\.)xn--/.test(url.hostname)) return null;
  const own = OWN_HOSTS.has(url.hostname) && !url.port;
  if (own && /^\/api(\/|$)/i.test(url.pathname)) return null;
  // Two slashes at the start of a path would leave the game.
  const path = own && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}${url.hash}` : null;
  return { kind: "link", text: typed, href: url.href, path };
}

export function messageParts(body: string): MessagePart[] {
  const parts: MessagePart[] = [];
  const say = (text: string) => {
    const before = parts[parts.length - 1];
    if (!text) return;
    if (before?.kind === "text") before.text += text;
    else parts.push({ kind: "text", text });
  };
  let at = 0;
  for (const m of body.matchAll(/(?<![\w@/.-])https?:\/\/[^\s<>]+/gi)) {
    const typed = withoutEnding(m[0]);
    const link = linkFor(typed);
    if (!link) continue;
    say(body.slice(at, m.index));
    parts.push(link);
    at = m.index + typed.length;
  }
  say(body.slice(at));
  return parts;
}
