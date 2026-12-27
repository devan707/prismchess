/**
 * The sets, boards and gallery looks that ship with the game.
 *
 * Adding one needs no code. Pack the pictures with scripts/pack-art.py, then:
 *   src/assets/sets/<id>/      <PIECE>_white.webp, <PIECE>_black.webp, set.json
 *   src/assets/looks/<group>/  <name>_white.webp, <name>_black.webp
 *   src/assets/looks/<group>@<set id>/   the same names, drawn to match that set
 *   src/assets/boards/         <theme>_light.webp, <theme>_dark.webp
 */
import { ALL_BUILTIN_IDS } from "@/game/pieces";
import type { Color } from "@/game/types";
import { isOwnPicture, resolveLook, type Drawing, type ResolveInput } from "./resolve";
import type { Art, BoardTheme, LibraryLook, PieceSet } from "./types";

const files = import.meta.glob<string>("../assets/{sets,looks}/*/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
const boardFiles = import.meta.glob<string>("../assets/boards/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
type SetInfo = Omit<PieceSet, "looks"> & {
  order?: number;
  /** Another set that fills in every piece this one has no picture for. */
  extends?: string;
  /** Pieces that wear a gallery look: { "K": "animals/lion" }. */
  wears?: Record<string, string>;
};
const setInfo = import.meta.glob<SetInfo>("../assets/sets/*/set.json", {
  eager: true,
  import: "default",
});

const title = (s: string) => {
  const t = s.replace(/-/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** "art:emerald/K_white" → the picture's address in this build. */
const bundled: Record<string, string> = {};
const setLooks: Record<string, Record<string, Art>> = {};
export const LIBRARY: Record<string, LibraryLook> = {};

for (const [path, url] of Object.entries(files)) {
  const [kind, folder, file] = path.replace("../assets/", "").replace(".webp", "").split("/");
  const m = /^(.*)_(white|black)$/.exec(file);
  const name = m ? m[1] : file;
  const ref = `art:${folder}/${file}`;
  bundled[ref] = url;
  let art: Art;
  if (kind === "sets") {
    art = (setLooks[folder] ??= {})[name] ??= { white: "" };
    if (!m) art.neutral = true;
  } else {
    const [group, set] = folder.split("@");
    const id = `${group}/${name}`;
    const look = (LIBRARY[id] ??= { id, name: title(name), group, art: { white: "" } });
    art = set ? ((look.finishes ??= {})[set] ??= { white: "" }) : look.art;
  }
  if (m?.[2] === "black") art.black = ref;
  else art.white = ref;
}

/** Today's text and emoji symbols, kept for players who like them. */
const CLASSIC: PieceSet = {
  id: "classic",
  name: "Classic symbols",
  author: "Prism Chess",
  board: "classic",
  symbols: true,
  looks: {},
  finish: {
    white: { line: "#1c1917", rim: "#d6d3d1", fill: "#ffffff" },
    black: { line: "#f5f5f4", rim: "#57534e", fill: "#0c0a09" },
  },
};

export const SETS: PieceSet[] = [
  ...Object.values(setInfo)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map(({ extends: from, wears = {}, ...info }) => ({
      ...info,
      looks: {
        ...(from && setLooks[from]),
        ...setLooks[info.id],
        ...Object.fromEntries(Object.entries(wears).map(([piece, id]) => [piece, LIBRARY[id].art])),
      },
    })),
  CLASSIC,
];
export const DEFAULT_SET = "emerald";

/** Calm boards first, colorful ones last. A new one goes at the end. */
const BOARD_ORDER = [
  "slate",
  "marble",
  "stone",
  "walnut",
  "sage",
  "emerald",
  "night",
  "classic",
  "onyx",
  "crystal",
  "rose-gold",
  "snow",
];
const place = (id: string) => BOARD_ORDER.indexOf(id) + 1 || BOARD_ORDER.length + 1;

const boardIds = Object.keys(boardFiles).map((p) => /([^/]+)_(light|dark)\.webp$/.exec(p)![1]);
export const BOARDS: BoardTheme[] = [...new Set(["classic", ...boardIds])]
  .sort((a, b) => place(a) - place(b))
  .map((id) => ({
    id,
    name: title(id),
    light: boardFiles[`../assets/boards/${id}_light.webp`],
    dark: boardFiles[`../assets/boards/${id}_dark.webp`],
  }));

export const findSet = (id?: string | null) => SETS.find((s) => s.id === id);
export const findBoard = (id?: string | null) => BOARDS.find((b) => b.id === id);
export const isBuiltin = (id: string) => ALL_BUILTIN_IDS.includes(id);

const base = findSet(DEFAULT_SET) ?? CLASSIC;
const src = (ref: string) =>
  ref.startsWith("art:") ? (bundled[ref] ?? null) : isOwnPicture(ref) ? ref : null;

export function drawingFor(
  piece: { id: string; color: Color },
  def: ResolveInput["def"],
  set: PieceSet,
  overrides?: ResolveInput["overrides"],
): Drawing {
  return resolveLook({
    id: piece.id,
    color: piece.color,
    def,
    builtin: isBuiltin(piece.id),
    isBuiltin,
    set,
    base,
    overrides,
    library: LIBRARY,
    src,
  });
}

/** Pieces a custom piece can match, from the complete set. The Juggernaut is
 *  two squares wide and the Prism has no sides, so neither suits. */
export const MATCHABLE_PIECES: string[] = Object.keys(base.looks).filter(
  (id) => id !== "J" && id !== "Y",
);
