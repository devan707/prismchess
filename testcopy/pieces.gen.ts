// Writes pieces.json: pieces to open in the maker, and one game with several of them.
import { IDEAS } from "@/game/ideas";
import { build, line, START_WAYS, type Line } from "@/game/sentences";
import type { PieceDef } from "@/game/types";

const draft = (name: string, look: unknown, lines: Line[], structure = false) =>
  ({ name, description: "", look, emoji: "", iconMode: "library", structure, lines, needs: [], overrideEnabled: false, overridePts: 3, abilityRequest: "" });
const set = (piece: string) => ({ from: "set", piece }), lib = (id: string) => ({ from: "library", id });
const K = START_WAYS.K, N = START_WAYS.N;
const drafts = {
  dragon: draft("Fire Dragon", set("D"), [...K, line("attack", { hit: "line", dir: "orth", far: "1-", often: "3" })]),
  king: draft("Bear", lib("animals/bear"), [...K, line("team", { then: "castle" })]),
  horse: draft("War Horse", lib("medieval-and-war/mounted-knight"), [...N, line("team", { then: "along" })]),
  tower: draft("Watchtower", lib("medieval-and-war/watchtower"), [line("boost"), line("stand"), line("fall")], true),
  // As today's builder leaves a piece on the device.
  old: { name: "Old Archer", description: "Made before", emoji: "", iconMode: "library", look: set("A"), start: "", overrideEnabled: false, overridePts: 3, abilityRequest: "",
    options: [{ kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: 1, jumps: false, captures: true }] }],
    ranged: { enabled: true, timing: "replace", options: [{ direction: "any-diag", minDistance: 2, maxDistance: 3 }] },
    power: { does: "freeze", reach: "near", every: 5 }, promotes: ["Q"] },
};
const def = (id: string, name: string, look: unknown, lines: Line[], structure = false) =>
  ({ id: `u:${id}`, name, glyph: "♟", emoji: true, facesForward: true, builtinCustom: false, description: "", look, ...build(lines, structure) }) as PieceDef;
const idea = (id: string, name: string) => { const i = IDEAS.find((x) => x.name === name)!; return def(id, i.name, i.look, i.lines, i.structure); };
const custom = [def("dragon", "Fire Dragon", set("D"), drafts.dragon.lines), idea("zombie", "Zombie"), idea("spider", "Spider"), idea("cat", "Catapult"), idea("tower", "Watchtower")];
const back = ["u:cat", "u:spider", "u:zombie", "u:dragon", "K", "u:zombie", "u:spider", "R"];
const placements = back.flatMap((pieceId, c) => [
  { pieceId, color: "w", r: 0, c }, { pieceId: "P", color: "w", r: 1, c }, { pieceId: "P", color: "b", r: 6, c }, { pieceId, color: "b", r: 7, c },
]);
const design = { rows: 8, cols: 8, placements, reserves: { w: { "u:tower": 2 }, b: { "u:tower": 2 } }, customPieces: custom };
await Bun.write(new URL("./pieces.json", import.meta.url), JSON.stringify({ drafts, game: { name: "Strange Army", line: "", design, meta: { id: "try-army", name: "Strange Army", description: "", setup: { opponent: "computer", level: "easy", color: "w", minutes: null, increment: 0 } } } }));
