// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { isOwnPicture, resolveLook, type ResolveInput } from "../src/looks/resolve";
import type { PieceSet } from "../src/looks/types";

const finish = {
  white: { line: "#000", rim: "#ccc", fill: "#fff" },
  black: { line: "#fff", rim: "#333", fill: "#000" },
} as const;
const set = (id: string, pieces: string[], extra: Partial<PieceSet> = {}): PieceSet => ({
  id,
  name: id,
  author: "test",
  finish,
  looks: Object.fromEntries(
    pieces.map((p) => [p, { white: `/${id}/${p}_w`, black: `/${id}/${p}_b` }]),
  ),
  ...extra,
});
const base = set("emerald", ["K", "Q", "A", "TR"]);
const partial = set("crystal", ["K"]);
const classic = set("classic", [], { symbols: true });
const builtins = ["K", "Q", "A"];
const upload = "/api/public/piece-img/a/b.png";

const show = (o: Partial<ResolveInput>) =>
  resolveLook({
    id: "K",
    color: "w",
    builtin: builtins.includes(o.id ?? "K"),
    isBuiltin: (id) => builtins.includes(id),
    set: base,
    base,
    library: {
      "animals/fox": {
        id: "animals/fox",
        name: "Fox",
        group: "animals",
        art: { white: "/fox_w", black: "/fox_b" },
        finishes: { crystal: { white: "/crystal-fox_w", black: "/crystal-fox_b" } },
      },
    },
    src: (s) => (s.startsWith("http") ? null : s),
    ...o,
  });

describe("built-in pieces", () => {
  test("wear the set, one picture per side", () => {
    expect(show({ color: "w" })).toEqual({ kind: "side", src: "/emerald/K_w" });
    expect(show({ color: "b" })).toEqual({ kind: "side", src: "/emerald/K_b" });
  });
  test("fall back to Emerald when a set is missing one", () => {
    expect(show({ id: "K", set: partial })).toEqual({ kind: "side", src: "/crystal/K_w" });
    expect(show({ id: "Q", set: partial })).toEqual({ kind: "side", src: "/emerald/Q_w" });
  });
  test("stay symbols in the classic set", () => {
    expect(show({ set: classic })).toEqual({ kind: "symbol" });
  });
});

describe("custom pieces", () => {
  test("old emoji pieces and old uploads still draw", () => {
    expect(show({ id: "u:1", def: {} })).toEqual({ kind: "symbol" });
    expect(show({ id: "u:1", def: { imageUrl: upload } })).toEqual({ kind: "shared", src: upload });
  });
  test("the Trebuchet wears the set, and keeps its emoji in classic", () => {
    expect(show({ id: "u:4yazww", def: {} })).toEqual({ kind: "side", src: "/emerald/TR_w" });
    expect(show({ id: "u:4yazww", def: {}, set: classic })).toEqual({ kind: "symbol" });
  });
  test("library, matching and uploaded looks", () => {
    const wear = (look: never, more = {}) => show({ id: "u:1", def: { look }, ...more });
    expect(wear({ from: "library", id: "animals/fox" } as never)).toEqual({
      kind: "side",
      src: "/fox_w",
    });
    // Drawn to match the set that is showing, where there is one.
    expect(wear({ from: "library", id: "animals/fox" } as never, { set: partial })).toEqual({
      kind: "side",
      src: "/crystal-fox_w",
    });
    expect(wear({ from: "set", piece: "K" } as never, { set: partial })).toEqual({
      kind: "side",
      src: "/crystal/K_w",
    });
    expect(wear({ from: "set", piece: "A" } as never, { set: classic })).toEqual({
      kind: "symbol",
      piece: "A",
    });
    expect(wear({ from: "upload", white: "/w", black: "/b" } as never, { color: "b" })).toEqual({
      kind: "side",
      src: "/b",
    });
    expect(wear({ from: "upload", white: "/w" } as never, { color: "b" })).toEqual({
      kind: "shared",
      src: "/w",
    });
  });
  test("a broken look falls through instead of vanishing", () => {
    for (const look of [
      { from: "library", id: "gone" },
      { from: "upload", white: "https://elsewhere.example/x.png" },
      { from: "nonsense" },
      "text",
      null,
    ]) {
      expect(show({ id: "u:1", def: { look: look as never, imageUrl: upload } })).toEqual({
        kind: "shared",
        src: upload,
      });
    }
  });
});

test("the maker's pick for one piece wins over everything", () => {
  const overrides = {
    K: { from: "library", id: "animals/fox" },
    "u:1": { from: "set", piece: "Q" },
  } as const;
  expect(show({ overrides })).toEqual({ kind: "side", src: "/fox_w" });
  expect(show({ id: "u:1", def: { imageUrl: upload }, overrides })).toEqual({
    kind: "side",
    src: "/emerald/Q_w",
  });
});

test("only the game's own pictures are allowed", () => {
  expect(isOwnPicture(upload)).toBe(true);
  expect(isOwnPicture("data:image/png;base64,AAAA")).toBe(true);
  for (const bad of [
    "https://x.example/a.png",
    "//x.example/a.png",
    "javascript:1",
    "data:text/html,x",
    "data:image/svg+xml,x",
  ]) {
    expect(isOwnPicture(bad)).toBe(false);
  }
});
