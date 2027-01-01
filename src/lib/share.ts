/** Everything about how a page looks and travels when someone shares it. */

export const SITE_ORIGIN = "https://www.prismchess.app";
export const DEFAULT_SHARE_IMAGE = `${SITE_ORIGIN}/og-banner.jpg?v=5`;

/** The one address search engines should know a page by. */
export const canonical = (path: string) => [{ rel: "canonical", href: `${SITE_ORIGIN}${path}` }];

/** Address of the picture made for a shared page. */
export function shareImagePath(kind: "v" | "g" | "p" | "m", id: string): string {
  return `/api/public/share-img/${kind}/${encodeURIComponent(id)}.png`;
}

/** Title, description and picture tags for one shared page. */
export function shareMeta(o: { title: string; description: string; path: string; image: string; imageAlt: string }) {
  const url = `${SITE_ORIGIN}${o.path}`;
  const image = o.image.startsWith("http") ? o.image : `${SITE_ORIGIN}${o.image}`;
  const description = o.description.replace(/\s+/g, " ").trim().slice(0, 200);
  return [
    { title: o.title },
    { name: "description", content: description },
    { property: "og:title", content: o.title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: o.imageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: o.title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];
}

export type ShareTarget = { label: string; href: string };

/** Ready-made share pages of the big networks. */
export function shareTargets(url: string, text: string): ShareTarget[] {
  const u = (place: string) => encodeURIComponent(sharedOn(url, place));
  const t = encodeURIComponent(text);
  return [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${sharedOn(url, "whatsapp")}`)}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u("facebook")}` },
    { label: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u("x")}` },
    { label: "Reddit", href: `https://www.reddit.com/submit?title=${t}&url=${u("reddit")}` },
  ];
}

/** Says which place a link was shared in, so we can tell what brings players here. */
export const sharedOn = (url: string, place: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=${place}&utm_medium=share`;
