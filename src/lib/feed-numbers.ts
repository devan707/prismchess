/** Views, seconds and actions, by card. `visit:…` counts visits: new, back within a week, or after longer. */
export type Totals = Record<string, [views: number, seconds: number, acts: number]>;
export interface FeedNumbers {
  visits: number;
  /** Visits by somebody who was here in the week before. */
  back: number;
  cards: number;
  kinds: { kind: string; views: number; seconds: number; acts: number }[];
}
const KINDS: [string, RegExp][] = [
  ["Games by players", /^published:/], ["Our games", /^builtin:/], ["Pieces", /^p:/], ["Posts", /^[0-9a-f-]{36}$/], ["News", /^news:/], ["Our own cards", /./],
];

/** What the feed did in some days: how many came, who came back, how far they looked and what held them. */
export function feedNumbers(totals: Totals): FeedNumbers {
  const visits = (k: string) => totals[`visit:${k}`]?.[0] ?? 0;
  const kinds = new Map(KINDS.map(([kind]) => [kind, { kind, views: 0, seconds: 0, acts: 0 }]));
  let cards = 0;
  for (const [id, [views, seconds, acts]] of Object.entries(totals)) {
    if (id.startsWith("visit:")) continue;
    const k = kinds.get(KINDS.find(([, is]) => is.test(id))![0])!;
    k.views += views; k.seconds += seconds; k.acts += acts; cards += views;
  }
  return { visits: visits("new") + visits("back") + visits("late"), back: visits("back"), cards, kinds: [...kinds.values()].filter((k) => k.views) };
}
