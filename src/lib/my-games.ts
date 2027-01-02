interface Saved { id: string; createdAt: number; sharedId?: string }
interface Shared { id: string; created_at: string }

export type MyGame<D, G> = { shared: G; saved?: D } | { shared?: undefined; saved: D };

/** A player's games as one list, the newest first. One that's both on this device and shared is one game.
 *  Only a copy that's known to be of it counts: two games can have the same name. */
export function myGames<D extends Saved, G extends Shared>(saved: D[], shared: G[]): MyGame<D, G>[] {
  const copies = new Map<string, D>();
  for (const d of saved) {
    const has = d.sharedId && copies.get(d.sharedId);
    if (d.sharedId && shared.some((g) => g.id === d.sharedId) && (!has || has.createdAt < d.createdAt)) copies.set(d.sharedId, d);
  }
  const paired = new Set(copies.values()), when = (x: MyGame<D, G>) => Math.max(x.saved?.createdAt ?? 0, x.shared ? Date.parse(x.shared.created_at) : 0);
  return [
    ...shared.map((g): MyGame<D, G> => ({ shared: g, ...(copies.has(g.id) ? { saved: copies.get(g.id)! } : {}) })),
    ...saved.filter((d) => !paired.has(d)).map((d): MyGame<D, G> => ({ saved: d })),
  ].sort((a, b) => when(b) - when(a));
}
