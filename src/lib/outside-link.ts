/** A link to another site, when it is what it looks like. The database checks the same rules (outside_link). */
export function outsideLink(typed: string | null | undefined): { url: string; site: string } | null {
  const url = typed?.trim() ?? "";
  if (url.length > 500 || !/^https:\/\/[\x21-\x7e]+$/.test(url) || /[\\<>"]/.test(url)) return null;
  // "https://itch.io@elsewhere.com" goes to elsewhere.com, so the name has to end where the path starts.
  const host = /^https:\/\/([^/?#]+)/.exec(url)?.[1]?.toLowerCase() ?? "";
  if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host) || /(^|\.)xn--/.test(host) || /(^|\.)prismchess\.app$/.test(host)) return null;
  return { url, site: host.replace(/^www\./, "") };
}
export const LINK_HELP = "Copy it from the address bar. It should start with https://";
/** The same page with another ending is the same game. The database has the same rule (outside_key_of). */
export const outsideKey = (url: string) => url.replace(/[?#].*$/s, "").toLowerCase().replace(/^https:\/\/(www\.)?/, "").replace(/\/+$/, "");
