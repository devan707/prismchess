import { createServerFn } from "@tanstack/react-start";
import { readFeed } from "@/lib/feed.functions";
import { asLine, newestFew, type LatestThing } from "@/lib/latest";

/** The newest few things in the feed, for Home. It asks the feed itself, so whatever is hidden,
 *  reported or by someone they blocked stays out here too, and sends only what the lines show. */
export const readLatest = createServerFn({ method: "POST" }).handler(async (): Promise<LatestThing[]> => {
  const lines = (page: Awaited<ReturnType<typeof readFeed>>) => page.items.flatMap((x) => asLine(x) ?? []);
  const first = await readFeed({ data: {} });
  const things = lines(first);
  // On a busy day the last topic can be a page further down.
  if (first.next && (things.length < 3 || !things.some((x) => x.kind === "topic"))) things.push(...lines(await readFeed({ data: { before: first.next } })));
  return newestFew(things);
});
