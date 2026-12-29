import type { Design, PieceDef } from "./types";

/** The same text for the same value, whatever order its keys came back in. */
const steady = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(steady).join()}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${k}:${steady(o[k])}`).join()}}`;
  }
  return JSON.stringify(v ?? null);
};

const rules = ({ look: _l, fx: _f, imageUrl: _i, glyph: _g, emoji: _e, ...p }: PieceDef) => p;
const held = (r?: Record<string, number | undefined>) =>
  Object.fromEntries(Object.entries(r ?? {}).filter(([, n]) => n));

/** The design without pieces that aren't in it. A built-in game carries whatever
 *  pieces the player has made, though none of them play. */
export function withoutSpares(d: Design): Design {
  const used = new Set([...d.placements.map((p) => p.pieceId), ...Object.keys(held(d.reserves?.w)), ...Object.keys(held(d.reserves?.b))]);
  return { ...d, customPieces: (d.customPieces ?? []).filter((p) => used.has(p.id)) };
}

/** Two designs with the same key play the same game. Pictures don't count. */
export function designKey(d: Design): string {
  return steady({
    size: [d.rows, d.cols],
    placements: d.placements.map((p) => steady(p)).sort(),
    // Only when there are some, so the key of every other game stays what it was.
    ...(d.squares?.length ? { squares: d.squares.map((s) => steady(s)).sort() } : {}),
    ...(d.rules ? { rules: d.rules } : {}),
    reserves: { w: held(d.reserves?.w), b: held(d.reserves?.b) },
    pieces: (d.customPieces ?? []).map((p) => steady(rules(p))).sort(),
  });
}
