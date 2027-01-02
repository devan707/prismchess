/**
 * What the Wizard makes of a wish: a piece in the same sentences that the piece maker uses.
 *
 * `checkSpell` turns what the AI sends back into sentences the rules know, and drops the rest.
 * `readWish` reads the plain words itself. It's there for when the AI can't be reached, and knows
 * only what the sentences can say.
 */
import { PIECE_LIBRARY } from "./pieces";
import { MAX_ABILITIES, MAX_RANGE, SELF, TOOK } from "./powers";
import type { PieceFx } from "@/fx/types";
import { asksFrom, openAsks, type Ask } from "./talk";
import { fxFrom, FX_WORDS, PATH_WORDS, pathLine } from "./spell-extras";
import {
  ABILITY_KINDS, abilityCount, BRINGABLE, isAbility, isResting, isWay, KIND, line, MAX_WAYS, partOf, plainLine, powerFrom, problemWith, setPart, START_WAYS, STRUCTURE_KINDS, tidy,
  type AbilityKind, type Line, type StructureKind,
} from "./sentences";

export interface Spell {
  name?: string;
  structure: boolean;
  lines: Line[];
  /** The part of the wish the game can't do yet, in the player's words. */
  missing?: string;
  /** What he asks back, one after another. */
  asks?: Ask[];
  /** The name of the picture in the gallery that fits it. */
  look?: string;
  /** What to draw, when they want a look that isn't in the gallery. */
  draw?: string;
  /** How its attacks look and sound. */
  fx?: PieceFx;
}

// ── What the AI is told, and what it may answer ────────────────────────────

/** Every sentence and every choice, written out from the sentences themselves so it can't go stale. */
export function vocabulary(): string {
  const kinds = ["own", "body", ...ABILITY_KINDS, ...STRUCTURE_KINDS, "stand", "fall"] as const;
  // A long list of choices is written out once. Where another kind has the very same one, it says so.
  const told = new Map<string, string>();
  const short = (k: string, p: string, words: string) => {
    const was = told.get(words);
    if (!was && words.length > 100) told.set(words, `the same as "${p}" of ${k}`);
    return was ?? words;
  };
  return kinds.map((k) => {
    const parts = new Map<string, Map<string, string>>();
    const seen = (l: Line, once = "") => {
      for (const p of new Set(Object.keys(KIND[k].start).concat("reach", "who", "where", "safe", "whose", "turns", "dir", "sides", "many", "room", "kings", "spot", "life", "at", "wall"))) {
        const info = partOf(l, p);
        if (!info) continue;
        const all = parts.get(p) ?? new Map<string, string>();
        if (info.pick) {
          // The same part can mean something else once another word is set, so he's told when.
          const { many, any, self, took } = info.pick;
          const key = `*${!!many},${any},${self},${took}`;
          if (!all.has(key)) all.set(key, `${once && `once ${once}: `}piece ids with commas between${many ? "" : ", only one"}${any ? `, "" is ${any}` : ""}${self ? `, "${SELF}" is ${self}` : ""}${took ? `, "${TOOK}" is the piece it took` : ""}`);
        }
        // "steps" is a path set by hand, which can't be put in one word.
        info.options?.forEach((o) => o.value !== "steps" && !(info.squares && /^x|^[2-9]/.test(o.value)) && (o.words === `every ${o.value} turns` ? all.set("n", 'every n turns, any number from 2 to 28, such as "3"') : all.set(o.value, o.words)));
        if (info.squares) {
          all.set("n", `up to n squares, any number from 2 to ${MAX_RANGE}, such as "4"`);
          all.set("xn", `exactly n squares, never sooner, such as "x4"`);
        }
        if (info.sides) { all.clear(); all.set("F,R", "any mix of F front, R right, B behind and L left with commas between"); }
        if (info.compass) all.set("N,E", "any mix of N, NE, E, SE, S, SW, W and NW with commas between, N is forward and E to its right");
        if (info.range) all.set("a-b", "from a to b squares away, such as 2-4, or without the b for a or more, such as 2-");
        parts.set(p, all);
      }
    };
    const first = line(k);
    seen(first);
    // Some words are there only once another one is set.
    for (const p of Object.keys(first.v)) partOf(first, p)?.options?.forEach((o) => seen(setPart(first, p, o.value), `${p} is "${o.value}"`));
    return `${k} (${KIND[k].name}${KIND[k].line ? `: ${KIND[k].line}` : ""}). Example: "${plainLine(first)}" is ${JSON.stringify({ k, v: first.v })}\n${[...parts].map(([p, all]) => `  ${p}: ${short(k, p, [...all].map(([v, w]) => `${v[0] === "*" ? "" : `"${v}" `}${w}`).join("; "))}`).join("\n")}`;
  }).join("\n") + `\n${PATH_WORDS}`;
}
/** How a piece's attacks can look and sound. */
export { FX_WORDS };
/** Every piece it can turn into or put down, for "any piece". */
export const ANY_PIECE = BRINGABLE.join(",");
/** What he answers about the wish, part by part. It's what keeps "missing" honest. */
export const partsWords = (by: string) => `"parts": every whole thing the wish asks for, not single words, each as [that part in the player's own words, what in your answer really does it: ${by} or "nothing"]. What they don't want, such as "no en passant", and what's true of every game anyway, such as that nobody moves in the middle of its turn, are done, never "nothing"`;
/** The parts of the wish that nothing does. */
/** That part is there already: hitting a piece and everything beside it is what an explosion is. */
export const blasts = (part: string, lines: Line[]) => lines.some((l) => l.k === "attack" && l.v.hit === "blast" && l.v.when !== "hit")
  && /\b(next to|beside|around|surround\w*|adjacent|nearby|explo\w*|blow\w*|blast\w*)\b/i.test(part) && !/\b(taken|captured|dies|dead|destroyed|own|my|mine|friend\w*|kings?|[2-9]|two|three|four|five)\b/i.test(part);
/** Chess as it is, which they start from: it can't be missing. "Normal chess but the rooks can shoot." */
export const plainChess = (part: string) => /^(?:(?:just|it'?s|its|a|the|like|playing|play)\s+)*(?:normal|regular|standard|classic(?:al)?|usual|ordinary|basic)\s+(?:game\s+of\s+)?chess(?:\s+(?:game|board|rules|set ?up))?[\s.,!]*$/i.test(part.trim());
/** What makes way for something else: "instead of shooting". It isn't a thing to make, and whether it's gone is seen by the second look. */
const madeWay = (part: string) => /^(?:instead of|rather than|in place of)\s+(?:[\p{L}\p{N}'’-]+\s*){1,5}[.,;!]*$/iu.test(part.trim());
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
export function undone(raw: unknown, lines: Line[] = []): string | undefined {
  const left = (Array.isArray(raw) ? raw : []).flatMap((x) => {
    const [part, by] = Array.isArray(x) ? x : [];
    // His own question goes along with an answer in their words. That's no part of a wish.
    return typeof part === "string" && part.trim() && by === "nothing" && !/^(no|not|never|without|can'?t|cannot)\b.*en.?passant|^regardless\b|\?\s*$/i.test(part.trim()) && !/^(?:(?:ok(?:ay)?|yes|yeah|sure)[\s,.!]*)*(?:do (?:that|it|so)|go (?:ahead|for it))[\s.!]*$/i.test(part.trim()) && !blasts(part, lines) && !plainChess(part) && !madeWay(part) ? [part.trim().replace(/[.,;\s]+$/, "")] : [];
  });
  return left.length ? left.join(", ").slice(0, 300) : undefined;
}
export const pieceNames = () => ["K", ...BRINGABLE].map((id) => `${id} ${PIECE_LIBRARY[id].name}`).join(", ");

const KINDS = new Set<string>(["own", "body", ...ABILITY_KINDS, ...STRUCTURE_KINDS, "stand", "fall"]);
/** Sentences the rules know, from an answer that may hold anything. */
/** `was` is the piece it changes: the player's own pieces it names already may stay in it. `also` are
 *  the other new pieces of the same game, by the names he gave them. */
export function checkSpell(raw: unknown, was: Line[] = [], also: Map<string, string> = new Map()): Spell | null {
  const theirs = new Set(was.flatMap((l) => ["who", "into", "what"].flatMap((p) => l.v[p]?.split(",") ?? [])).filter((id) => id.startsWith("u:")).concat([...also.values()]));
  const r = raw as { look?: unknown; draw?: unknown; fx?: unknown; structure?: unknown; lines?: unknown; name?: unknown; missing?: unknown; parts?: unknown; asks?: unknown } | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.lines)) return null;
  // Something that does what characters do isn't a structure, whatever he calls it: a bomb has to be able to go off.
  const kinds = r.lines.map((l) => (l as { k?: unknown } | null)?.k), structure = r.structure === true && !kinds.some((k) => (ABILITY_KINDS as unknown[]).includes(k)) && !(kinds.some((k) => isWay({ k } as Line)) && !kinds.some((k) => (STRUCTURE_KINDS as unknown[]).includes(k)));
  let unknown = false, crowned = false, alone = "";
  const read = (raw: unknown) => (Array.isArray(raw) ? raw : []).flatMap((x): Line[] => {
    const l = x as { id?: unknown; k?: unknown; v?: unknown; steps?: unknown };
    const id = typeof l?.id === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(l.id) ? l.id : undefined;
    if (l?.k === "path") { const path=pathLine(l.v as Record<string,unknown>,l.steps);return path?[{...path,...(id?{id}:{})}]:[]; }
    if (typeof l?.k !== "string" || !KINDS.has(l.k) || !l.v || typeof l.v !== "object") return [];
    if (l.k === "own" && (l.v as Line["v"]).far === "steps") return [];
    const v = Object.fromEntries(Object.entries(l.v).filter((e): e is [string, string] => typeof e[1] === "string" || typeof e[1] === "number").map(([p, value]) => [p, String(value).slice(0, 400)]));
    if (l.k === "body") return [fits({ k: "body", v: { ...line("body").v, ...v } })].map((x) => line("body", x.v));
    // Jumping over the one it takes needs two squares.
    if (l.k === "own" && v.jump === "take" && /^x?1$/.test(v.far ?? "1")) v.far = "2";
    // An ability that reaches "5" reaches up to 5.
    if (["attack", "place", "magic", "carry"].includes(l.k) && /^\d\d?$/.test(v.far ?? "")) v.far = `1-${v.far}`;
    for (const p of ["who", "into", "what"]) if (v[p] && !["all", "foes", "mine", "both", "self", "taken"].includes(v[p])) {
      const said = v[p];
      v[p] = [...new Set(said.split(",").map((s) => also.get(s.trim()) ?? s.trim()).filter((id) => id === SELF || id === TOOK || BRINGABLE.includes(id) || theirs.has(id)))].join(",");
      // Only pieces he doesn't know, such as "a car": without them it would go with every piece, and nobody asked for that.
      if (!v[p] && l.k === "change" && /^[KGL]$/.test(said.trim())) { crowned = true; return []; }
      if (!v[p] && !["attack", "magic"].includes(l.k) && !/^(any|every|enem|friend|own|opponent|piece)/i.test(said.trim())) { unknown = true; alone = said.trim(); return []; }
    }
    // Turning into nothing in particular would make it a Queen.
    if (l.k === "change" && v.into === "" && v.who !== "taken" && v.when !== "end") return [];
    // Swapping places and protecting are things a character does too, with sentences of its own.
    if (!structure && l.k === "carry") return [line("team", { then: "swap", who: "", where: v.far ?? "anywhere", often: v.often ?? "1", ...(v.who === "both" ? { whose: "both" } : {}) })];
    if (!structure && l.k === "boost" && v.gain) return [line("guard", { who: v.who === "both" ? "both" : "mine", gain: v.gain })];
    return [{...line(l.k as "own", v),...(id?{id}:{})}];
  });
  let lines = read(r.lines);
  const nobody = unknown;
  // Nothing goes off when it's taken yet, and leaving something behind isn't that.
  if (/\b(explo|blow|blast|deton)/i.test(undone(r.parts) ?? "")) lines = lines.filter((l) => l.v.when !== "hit");
  lines = lines.filter((l) => (structure ? !isWay(l) && !(ABILITY_KINDS as string[]).includes(l.k) : isWay(l) || l.k === "body" || (ABILITY_KINDS as string[]).includes(l.k)));
  lines = whole(lines, structure);
  // One that only takes would hardly ever move, and nobody asks for that.
  if (!structure && lines.filter(isWay).every((l) => l.v.does === "take")) lines = lines.map((l) => (isWay(l) ? { ...l, v: { ...l.v, does: "both" } } : l));
  // Two that can't go together: the first stays, and the player hears about the other one.
  let lost: Line | undefined;
  if (!structure && !problemWith(lines.filter(isWay), false)) lines = lines.filter((l) => !isWay(l)).reduce<Line[]>((all, l) => {
    if (!problemWith([...all, l], false)) return [...all, l];
    lost ??= l;
    return all;
  }, lines.filter(isWay));
  if (problemWith(lines, structure)) return null;
  // With no room for one more he sometimes takes out one that nobody asked him to take out.
  const does = (l: Line) => [l.k, l.v.does ?? l.v.then ?? l.v.gain ?? "", l.v.hit === "self" ? "self" : ""].join(), had = was.filter((l) => isAbility(l) || isResting(l));
  const out = had.length >= MAX_ABILITIES && abilityCount(lines) >= MAX_ABILITIES ? had.find((l) => !lines.some((x) => does(x) === does(l))) : undefined;
  const text = (x: unknown, n: number) => (typeof x === "string" && x.trim() ? x.trim().slice(0, n) : undefined);
  const asks = asksFrom(r.asks, lines, read);
  const look = text(r.look, 60), draw = text(r.draw, 200), fx = fxFrom(r.fx);
  return { name: text(r.name, 40), structure, lines, missing: undone(r.parts, lines) ?? text(r.missing, 300) ?? (lost && (lost.v.when === "hit" ? "leaving more than one kind of piece behind" : plainLine(lost).replace(/\.$/, ""))) ?? (out && `a fourth ability. To make room, this one had to go: ${plainLine(out).replace(/\.$/, "")}`) ?? (crowned ? "turning into a King" : undefined) ?? (!structure && r.lines.some((l) => { const x = l as { k?: unknown; v?: { how?: unknown } } | null; return x?.k === "fall" && x.v?.how === "never"; }) ? "can't be captured" : undefined) ?? (nobody ? (/^[KGL]$/.test(alone) ? (list(r.parts).map((x) => (Array.isArray(x) && x[1] === "lines" && typeof x[0] === "string" && /\bkings?\b/i.test(x[0]) ? x[0].trim().slice(0, 120) : "")).find(Boolean) ?? "something with only a King") : "working with a piece the Wizard doesn't know") : undefined), ...(look ? { look } : {}), ...(draw ? { draw } : {}), ...(fx ? { fx } : {}), ...(asks.length ? { asks } : {}) };
}

/** One that faces the way it goes is longer than it's wide, and two squares don't turn by an eighth. */
const fits = (l: Line): Line => ({ ...l, v: { ...l.v, ...(l.v.size === "wide" && l.v.how === "moved" ? { size: "long" } : {}), ...(l.v.by === "1" && ["wide", "long"].includes(l.v.size) ? { by: "2" } : {}) } });

/** Not too many of anything, and everything a structure needs. */
function whole(lines: Line[], structure: boolean): Line[] {
  if (structure) {
    const does = lines.filter(isAbility).slice(0, 1);
    return does.length ? [...does, lines.find((l) => l.k === "stand") ?? line("stand"), lines.find((l) => l.k === "fall") ?? line("fall", does[0].k === "flip" ? { how: "never" } : {})] : [];
  }
  const ways = lines.filter(isWay).filter((l, i, all) => all.findIndex((x) => JSON.stringify([x.k, x.v, x.steps]) === JSON.stringify([l.k, l.v, l.steps])) === i).slice(0, MAX_WAYS);
  // A way that rests takes the room of an ability.
  let room = MAX_ABILITIES;
  const kept = [...ways, ...lines.filter(isAbility), ...lines.filter((l) => l.k === "body").map(fits).filter((l) => l.v.how !== "ahead" || l.v.size !== "one").slice(0, 1)].filter((l) => (!isAbility(l) && !isResting(l)) || room-- > 0);
  return kept.some(isWay) ? kept : [...START_WAYS.K, ...kept];
}

// ── Reading plain words ────────────────────────────────────────────────────

const NAMES: [RegExp, string][] = [
  [/\bpawns?\b/, "P"], [/\bknights?\b|\bhorses?\b/, "N"], [/\bbishops?\b/, "B"], [/\brooks?\b/, "R"], [/\bqueens?\b/, "Q"],
  [/\barchers?\b/, "A"], [/\bdragons?\b/, "D"], [/\bbarricades?\b/, "X"], [/\bnecromancers?\b/, "M"], [/\bshape\s?shifters?\b/, "S"], [/\bassassins?\b/, "Z"],
];
/** What it builds or leaves, in words for a Barricade. */
const WALLS = /\b(walls?|barriers?|fences?|rocks?|boulders?|stones?|bricks?|roadblocks?)\b/;
const LIKE: [RegExp, string][] = [[/\bkings?\b/, "K"], ...NAMES.slice(0, 5)];
const NUMBER: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
const digits = (t: string) => t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\b(?=\s+(more\s+|other\s+)?(squares?|spaces?|tiles?|turns?|moves|rounds?|times))/g, (w) => String(NUMBER[w]));
const pieceIn = (t: string) => NAMES.filter(([r]) => r.test(t)).map(([, id]) => id).filter((id) => BRINGABLE.includes(id));

function restIn(t: string): string | undefined {
  if (/\bonce (a|per) game\b|\bone time\b|\bonly once\b/.test(t)) return "0";
  if (/\btwice (a|per) game\b|\b2 times\b/.test(t)) return "x2";
  if (/\b3 times (a|per) game\b|\bthree times\b/.test(t)) return "x3";
  const n = t.match(/\b(?:every|once in|once per) (\d+)(?:st|nd|rd|th)? (?:turns?|moves|rounds?)\b/)?.[1] ?? t.match(/\b(?:rests?|waits?|recharges?|cooldown)\D{0,16}(\d+)/)?.[1];
  if (n) return String(Math.min(20, Math.max(1, +n)));
  if (/\bevery other turn\b/.test(t)) return "2";
  if (/\b(every|each) (turn|time)\b|\balways\b/.test(t)) return "1";
  return undefined;
}
const whenIn = (t: string) => (/\b(when|if|after|once|whenever|every time|each time)\b[^.,]{0,18}\b(takes|captures|kills|eats|attacks|took|capture|capturing|taking)\b|\b(up)?on (a )?captur(e|ing)\b/.test(t) ? "cap"
  : /\bbefore (it|he|she)? ?mov/.test(t) ? "before" : /\bafter (it|he|she)? ?mov/.test(t) ? "after" : "turn");
const squaresIn = (t: string) => { const m = t.match(/\b(\d+)(?:\s*(?:to|or|-)\s*(\d+))? (?:squares?|spaces?|tiles?)\b/); return m ? (m[2] ? [+m[1], +m[2]] : [1, +m[1]]).map((n) => Math.min(MAX_RANGE, Math.max(1, n))) : undefined; };
function reachIn(t: string, or: string): string {
  if (/\b(anywhere|any square|whole board|entire board|across the board|on the board|from afar|everywhere)\b/.test(t)) return "anywhere";
  if (/\b(beside|next to|adjacent|around it|near it|nearby|touching)\b/.test(t)) return "next";
  const least = t.match(/\bat ?least (\d+)|\b(\d+) or more (?:squares?|spaces?|tiles?)\b|\bmore than (\d+) (?:squares?|spaces?|tiles?)\b/);
  if (least) return `${Math.min(10, +(least[1] ?? least[2] ?? +least[3] + 1))}-`;
  const s = squaresIn(t) ?? t.match(/\bradius (?:of )?(\d+)/)?.slice(1).map((n) => Math.min(10, Math.max(1, +n)));
  if (s) return s.length > 1 ? `${s[0]}-${s[1]}` : `1-${s[0]}`;
  if (/\b(in a line|same (row|line|column|file)|line of sight)\b/.test(t)) return "line";
  return or;
}
const wayIn = (t: string, or: string) => {
  const diag = /\bdiagonal/.test(t), straight = /\b(straight|orthogonal|rows?|columns?|files?)\b/.test(t);
  return diag && /\bforward|ahead/.test(t) ? "fdiag" : diag && straight ? "all" : diag ? "diag" : /\bbackwards?\b|\bbehind\b/.test(t) ? "back" : /\bforwards?\b|\bahead\b/.test(t) ? "fwd" : /\bsideways?\b|\bleft (and|or) right\b/.test(t) ? "side"
    : /\b(any|every|all) (way|direction)s?\b/.test(t) ? "all" : straight ? "orth" : or;
};

const own = (v: Line["v"]) => line("own", v);
/** Pieces from other kinds of chess that people ask for by name. */
const KNOWN: [RegExp, () => Line[]][] = [
  [/\b(knight|night) ?-?riders?\b/, () => [own({ far: "LL" })]],
  [/\blike (?:an? |the )?(?:queen and (?:an? )?knight|amazon)\b/, () => [...START_WAYS.Q, ...START_WAYS.N]],
  [/\blike (?:an? |the )?grass ?hoppers?\b/, () => [own({ far: "any", jump: "hop" })]],
  [/\blike (?:an? |the )?(?:chinese )?cannons?\b/, () => [own({ far: "any", dir: "orth", does: "move" }), own({ far: "any", dir: "orth", does: "take", jump: "past" })]],
  [/\blike (?:an? |the )?camels?\b/, () => [own({ far: "L3" })]],
  [/\blike (?:an? |the )?(?:in )?checkers? king\b/, () => [own({ dir: "diag", does: "move" }), own({ far: "2", dir: "diag", jump: "take" })]],
  [/\blike (?:an? |the )?(?:in )?(?:checkers?|draughts)\b/, () => [own({ dir: "fdiag", does: "move" }), own({ far: "2", dir: "fdiag", jump: "take" })]],
];
const HOW = /\b(?:moves?|jumps?|goes|go|walks?|slides?|flies|fly|acts?|works?)\b/;
/** "Every 3 turns it can move like a queen": the ways it can only go now and then, and what else the wish says. */
function restingIn(t: string): [ways: Line[], rest: string] {
  const parts = t.replace(/\b((?:every|once) [^.,;]{1,16}), (?=(?:it|he|she) )/g, "$1 ").split(/([.;]|, (?:and|but|then) |, |\b(?:and|but|then) (?=(?:once|every|twice|it|he|she|can|also)\b))/);
  const ways: Line[] = [];
  const rest = parts.filter((s) => {
    const often = restIn(s);
    if (!often || often === "1") return true;
    const does = ` ${s.replace(/\b(?:once )?(?:every|in|per) (?:other|\d+)(?:st|nd|rd|th)? (?:turns?|moves|rounds?)\b|\bonce in \d+ turns?\b|\b(?:once|twice|\d+ times|three times) (?:a|per) game\b|\bonly once\b/g, " ").replace(/^\s*(?:(?:it|he|she|this piece|the piece|that|which|who|to|can|may|also|then|and|but|only)\s+)+/, "").trim()} `;
    // Only when it's about nothing but where it goes.
    if (does.search(HOW) !== 1 || abilityIn(does.replace(/\blike (?:an? |the )?[a-z]+/, " "))) return true;
    const its = waysIn(does).map((l) => setPart(l, "when", often));
    ways.push(...its);
    return !its.length;
  });
  return [ways, rest.join("")];
}
/** "4 pawns around it": which squares they go to, or nothing for one piece on one square. */
function aroundIn(t: string): Line["v"] | undefined {
  if (/\bin front of (?:it|itself|him|her)\b/.test(t)) return { far: "each", dir: "fwd" };
  const n = t.match(/\b(2|3|4|5|6|7|8|two|three|four|five|six|seven|eight|several|many|some) (?:[a-z]+ ){0,2}?(?:pawns|knights|horses|bishops|rooks|queens|archers|dragons|barricades|necromancers|assassins|walls|rocks|stones|copies|clones|babies|pieces|more)\b/)?.[1];
  const said = /\bcorners?\b|\bdiagonal/.test(t) ? "diag" : /\b(?:both sides|left and right)\b/.test(t) ? "side" : /\ball around\b|\bsurround|\bcompletely around\b/.test(t) ? "all" : /\b(?:all|every|each|4|four) sides?\b/.test(t) ? "orth" : undefined;
  if (!n && !(said && /\b(?:all|every|each|both|surround\w*)\b/.test(t))) return undefined;
  const count = NUMBER[n ?? ""] ?? +(n ?? 0);
  if (!said && !/\baround|beside|next to\b/.test(t)) return undefined;
  return { far: "each", dir: count === 8 ? "all" : count === 4 && said === "all" ? "orth" : (said ?? (count === 2 ? "side" : count > 4 ? "all" : "orth")) };
}
/** Whose lost piece it brings back. */
const lostBy = (t: string) => (/\b(?:either (?:side|player)|both (?:sides|players)|any (?:side|dead|fallen|taken|captured|lost)|friend or (?:foe|enemy)|enem(?:y|ies) or (?:friends?|allies|ally)|friends? or enem(?:y|ies)|like (?:the |a )?necromancer)\b/.test(t) ? "any"
  : /\b(?:enem(?:y|ies)|enemy's|opponents?|opponent's|foes?|their|other side|other side's|it (?:took|has taken|captured|killed|has killed)|you(?:'ve| have)? (?:took|taken|captured|killed))\b/.test(t) ? "theirs" : "lost");
const WHERE_FELL = /\b(?:where (?:it|they|he|she) (?:last )?(?:fell|died|(?:was|were|got) (?:taken|captured|killed|lost))|(?:on|to|at) (?:the|its|their) (?:square|spot|place|grave)s? (?:it|they|where|of death)|where (?:the|that) (?:\w+ )?(?:fell|died)|on (?:its|their|the) graves?|like (?:the |a )?necromancer)\b/;
/** Twins that fall together. */
const ONE_LIFE = /\bshares? (?:one|a|the same|their) (?:life|soul)\b|\b(?:both|the other(?: one)?|its twin|the twin) (?:also |too )?(?:dies?|die|falls?|(?:is|are|gets?) (?:also )?(?:taken|captured|killed|gone|lost|removed))\b|\b(?:die|fall|are taken|are captured) together\b|\blike (?:the |a )?(?:twin towers?|shadow knights?)\b/;
/** It takes all of them, and not only the first: "tramples everything in its way". */
const TRAMPLES = /\b(?:tramples?|trampling|mows? (?:down|through)|pl(?:ough|ow)s? through|barrels? through|bulldoz\w*|(?:runs?|rolls?|drives?) (?:over|down)|(?:smash|crash)(?:es)? through)\b|\b(?:takes?|captures?|kills?|crush(?:es)?|destroys?|goes through)\b[^.,;]{0,12}\b(?:every|all|each|any)[^.,;]{0,24}\b(?:in (?:its|the|her|his) (?:way|path|line)|along the way|on (?:its|the) way|it (?:passes|goes) (?:through|over))\b/;
/** The ways it says it moves. */
function waysIn(t: string): Line[] {
  if (!TRAMPLES.test(t)) return plainWays(t);
  // How far and where to is said around it, if it's said.
  const rest = t.replace(TRAMPLES, ", "), all = plainWays(rest), far = all.some((l) => l.k === "own" && l.v.far !== "1" && l.v.far[0] !== "L");
  if (far) return all.map((l) => (l.k === "own" && l.v.far !== "1" && l.v.far[0] !== "L" ? setPart(l, "jump", "run") : l));
  return [...all, own({ far: String(squaresIn(t)?.[1] ?? "any"), dir: wayIn(t, "orth"), jump: "run" })];
}
function plainWays(t: string): Line[] {
  const known = KNOWN.find(([r]) => r.test(t));
  if (known) return known[1]();
  const out: Line[] = [];
  for (const m of t.matchAll(/\b(?:mov(?:es|e|ing)|jumps?|go(?:es)?|walks?|slides?|flies|works?|acts?)\b[^.,;]{0,24}?\blike (?:an? |the )?([^.;]*)/g)) {
    // "like a knight and a bishop", up to what it does next.
    const said = m[1].split(/\b(?:that|which|but|can|when|who|it|then|with|freez|shoot|fir|put|plac|summon|spawn|leav|build|drop|lay|mak)/)[0];
    for (const [r, id] of LIKE) if (r.test(said)) out.push(...START_WAYS[id]);
  }
  if (out.length) return out;
  if (/\b(?:takes?|captures?|kills?)\b[^.,;]{0,24}\bby (?:jump|hop|leap)ing over\b|\b(?:jumps?|hops?|leaps?) over (?:an? |the )?(?:enem(?:y|ies)|pieces?) (?:to|and) (?:take|capture|kill)s?\b/.test(t)) return [...START_WAYS.K.map((l) => setPart(l, "does", "move")), own({ far: "2", jump: "take" })];
  const side = t.match(/\b([23]) squares? (?:and|then) 1 (?:to the side|sideways|square to the side)\b/);
  if (side) return [line("own", { far: side[1] === "3" ? "L3" : "L" })];
  if (/\bneeds? (a|another|some) (piece|one|friend|enemy)s? to (jump|hop|leap)\b/.test(t)) return [...START_WAYS.K.map((l) => setPart(l, "does", "move")), line("own", { far: "x2", jump: "need" })];
  // "It lunges 3 squares ahead", "it stings behind it": where it takes, and nothing else.
  const bite = t.match(/\b(?:lunges?|stings?|bites?|pounces?|only (?:takes?|captures?)|(?:takes?|captures?)(?= (?:only |\d|back|side|diag|forw|behind|ahead)))\b([^.,;]*)/);
  const biteWay = bite ? wayIn(bite[1], "") : "";
  if (bite && biteWay) {
    const n = squaresIn(bite[1])?.[1] ?? 1, first = t.slice(0, bite.index).match(/\b(?:moves?|walks?|runs?)\b([^.,;]*)/);
    return [...(first ? [line("own", { does: "move", far: String(squaresIn(first[1])?.[1] ?? 1), dir: wayIn(first[1], "all") })] : START_WAYS.K.map((l) => setPart(l, "does", "move"))), line("own", { does: "take", far: String(n), dir: biteWay })];
  }
  const go = t.match(/\b(moves?|slides?|jumps?|hops?|leaps?|walks?|runs?|steps?|crawls?|flies)\b(?! (?:beside|with|along|again))([^.,;]*)/);
  if (!go) return out;
  const said = go[2].split(/\b(?:and (?:then )?(?:freez|shoot|fir|tak|turn|bring|swap|throw|can|build|leav|mak|summon|put|plac|drop|call|spawn|lay)|that\b|when\b)/)[0], n = squaresIn(said)?.[1], jump = /jump|hop|leap/.test(go[1]);
  if (jump && /\b(over (a|another|other|its|my)|needs?)\b/.test(said) && !n) return [...START_WAYS.K, line("own", { far: "x2", jump: "need" })];
  const any = /\b(any distance|as far as|all the way|unlimited|whole)\b/.test(said) || (/slides?/.test(go[1]) && !n);
  const dir = wayIn(said, "");
  if (!n && !any && !dir) return out;
  const far = any ? "any" : n && n > 1 && (/\bexactly\b/.test(said) || (jump && !/\bup to\b/.test(said))) ? `x${n}` : String(n ?? 1);
  return [line("own", { far, dir: dir || "all", ...(jump ? { jump: "yes" } : {}), ...(/\bwithout (taking|capturing)\b|\bcan'?t (take|capture)\b/.test(t) ? { does: "move" } : {}) })];
}

/** "Into the wall and it bursts", "off the edge": what it pushes is taken at the edge of the board. */
const EDGE = /\b(?:into|against|off|over|at|hits?|reach(?:es)?)\b[^.;]{0,16}\b(?:walls?|edge|border|board|side)\b/;
const STILL = /\b(wall|gate|door|tower|watchtower|fence|bridge|well|statue|castle|fort|fortress|shrine|pillar|trap|stairs|ring|tree|rock|totem|banner|flag|altar|portal|building|structure)\b/;

const foes = (t: string): Line["v"] => (/\b(enem(y|ies)|opponent)/.test(t) ? { whose: "foes" } : {});
/** Magic on everyone in reach: "freezes every enemy next to it". */
const onAll = (t: string): Line["v"] => (/\b(?:every|all|everyone|everything|each)\b(?! (?:other|turn|\d))/.test(t) ? { many: "all" } : {});
/** Trading places with the King as well. */
const withKing = (t: string): Line["v"] => (/\bkings?\b/.test(t) && !/\b(?:not|except|but|never|without)\b[^.;]{0,12}\bkings?\b/.test(t) ? { kings: "yes" } : {});
const turnsIn = (t: string): Line["v"] => { const n = t.match(/\bfor (\d) (?:turns?|moves|rounds?)\b/)?.[1]; return n && +n > 0 && +n <= 6 ? { turns: n } : {}; };
/** The sides of itself that a wish names. */
const sidesSaid = (t: string): string[] => [["F", /\bfront\b|\bahead\b/], ["B", /\bback\b|\bbehind\b|\brear\b/], ["L", /\bsides?\b|\bleft\b/], ["R", /\bsides?\b|\bright\b/]].flatMap(([s, r]) => ((r as RegExp).test(t) ? [s as string] : []));
/** Armor that takes one hit for it: "armor that breaks", "it takes two hits". */
const BREAKS = /\b(?:armou?r|shell|plates?|plating|shields?)\b[^.;]{0,30}\b(?:breaks?|broken|cracks?|cracked|shatters?|falls? off|comes? off|(?:one|1|first) hit)\b|\b(?:takes?|needs?|requires?|survives?|absorbs?|withstands?|endures?|can take)\b[^.;]{0,20}\b(?:two|2|one|1|the first|a second|a first|an? extra) (?:hits?|attacks?|strikes?|blows?)\b|\b(?:has|needs) to be (?:hit|taken|captured|attacked) (?:twice|two times|2 times)\b|\b(?:two|2) lives\b/;
/** What it can't be taken or shot from. */
function armorIn(t: string): Line["v"] | undefined {
  if (/\b(?:through|ignores?|pierces?|penetrates?)\b[^.;]{0,16}\barmou?r\b|\barmou?r[- ]piercing\b/.test(t)) return { gain: "pierce" };
  if (/\bprisms? (?:can'?t|cannot|never|doesn'?t|won'?t) (?:turn|change|flip|convert)|\b(?:immune to|safe from|unaffected by|ignores?) (?:the |a |an? )?prisms?\b|\b(?:can'?t|cannot|never) be (?:turned|changed|flipped|converted) by (?:the |a |an? )?prisms?\b/.test(t)) return { gain: "prism" };
  if (BREAKS.test(t)) {
    const at = sidesSaid(t);
    return { gain: "front", strong: "once", sides: (at.length ? ["F", "R", "B", "L"].filter((s) => at.includes(s)) : ["F", "R", "B", "L"]).join(",") };
  }
  // "It can only be taken from behind" is armor everywhere else.
  const only = t.match(/\bcan (?:only be|be) (?:taken|captured|killed|attacked|hit|shot) (?:only )?(?:from|in) ([^.;]*)|\b(?:weak|vulnerable|weak spot|open)\b[^.;]{0,16}\b(?:from|in|on|at) ([^.;]*)/);
  if (only && (/\bonly\b/.test(only[0]) || only[2])) {
    const open = sidesSaid(only[1] ?? only[2]);
    if (open.length && open.length < 4) return { gain: /\bshot\b/.test(only[0]) ? "shot" : "front", sides: ["F", "R", "B", "L"].filter((s) => !open.includes(s)).join(",") };
  }
  const no = t.match(/\b(?:(?:can'?t|cannot|can not|never) be (taken|captured|killed|attacked|hit|shot)|(?:is |are )?safe (?:from|on|at)|armou?r(?:ed)? (?:from|in|on|at))\b([^.;]*)|\b(front|back|side) armou?r\b/);
  if (!no) return undefined;
  const at = sidesSaid(no[3] ?? no[2] ?? ""), shot = no[1] === "shot" || /^\s*shots\b/.test(no[2] ?? "");
  if (shot) return { gain: "shot", ...(at.length ? { sides: at.join(",") } : {}) };
  return at.length ? { gain: "front", sides: at.join(",") } : undefined;
}
/** One part of a wish, as an ability. */
function abilityIn(said: string): Line | null {
  const often = restIn(said), t = said.replace(/\bevery (other|\d+)(st|nd|rd|th)? turns?\b|\beach turn\b|\bevery turn\b/g, " ").replace(/ (when|if)ever i (want|like|choose|say)\b/, " "), when = whenIn(t), pick = pieceIn(t), who = pick.join(",");
  const every = (or: string) => often ?? (when === "cap" ? "1" : or);
  const hit = t.match(/\bwhen (?:(?:it|he|she)(?:'s| is| gets)? )?(?:taken|captured|killed|dead|destroyed)\b(.*)|\bwhen (?:it|he|she) dies\b(.*)/), hits = hit ? t.slice(0, hit.index) : t;
  const ring = aroundIn(said);
  if (hits !== t || /\bleaves?\b.*\bbehind\b/.test(t)) {
    const after = pieceIn(hit?.[1] ?? hit?.[2] ?? ""), from = after.length && /\b(leaves?|turns?|becomes?|puts?|drops?|spawns?|makes?)\b/.test(hit?.[1] ?? hit?.[2] ?? "") ? after : pieceIn(hits.length > 4 ? hits : t);
    if (/\bblows? up|explod|\b(goes|takes?) .*\b(with it|along)\b/.test(t)) return line("attack", { when: "hit", hit: /\b(what|whatever|whoever|attacker|taker|capturer|the piece that)\b/.test(t) && !/\b(around|everything|beside|next to|adjacent|near)/.test(t) ? "taker" : "self" });
    return /\bturns? into|becomes?\b/.test(t) ? line("change", { when: "hit", into: from[0] ?? "P" }) : line("place", { when: "hit", what: from[0] ?? (WALLS.test(t) ? "X" : "P"), ...ring });
  }
  const armor = armorIn(t);
  if (armor) return line("guard", { who: !armor.strong && armor.gain !== "pierce" && armor.gain !== "prism" && /\b(friends?|pieces beside|around it|next to it)\b/.test(t) ? "mine" : "self", ...armor });
  if (/\b(?:extra (?:turn|move)|(?:moves?|goes?|attacks?|takes?|captures?|jumps?) (?:twice|again|two times|2 times|once more)|(?:another|second) (?:move|turn))\b/.test(t)) {
    const took = when === "cap" || /\b(?:takes?|captures?|attacks?) (?:twice|again|two times|2 times|once more)\b/.test(t);
    return line("again", { when: took ? "cap" : "after", next: /\b(?:takes?|captures?|attacks?) (?:twice|again|two times|2 times|once more)\b/.test(t) ? "take" : "any", often: often ?? (took ? "1" : "5") });
  }
  if (/\bcastl(e|es|ing)\b/.test(t)) return line("team", { then: "castle", who: who || "R" });
  if (/\b(pulls?|drags?|reels?|magnet\w*|attracts?|lassos?|hooks?)\b/.test(t)) return line("team", { then: "pull", who, far: String(Math.min(8, Math.max(2, squaresIn(t)?.[1] ?? 5))), often: often ?? "3", whose: /\b(friends?|own|my|your)\b/.test(t) ? "mine" : /\b(any|every) piece\b/.test(t) ? "both" : "foes" });
  if (/\b(push(es)?|shoves?|knocks? back|kicks?)\b/.test(t)) return line("team", { then: "throw", who, far: String(Math.min(8, squaresIn(t)?.[1] ?? 1)), often: often ?? "1", whose: /\b(friends?|own|my|your)\b/.test(t) ? "mine" : /\b(any|every) piece\b/.test(t) ? "both" : "foes", ...(EDGE.test(t) ? { wall: "crush" } : {}) });
  if (/\b(throws?|launch(es)?|flings?|toss(es)?|hurls?|catapults?)\b/.test(t)) return line("team", { then: "throw", who, far: String(Math.min(8, squaresIn(t)?.[1] ?? 3)), often: often ?? "3", ...foes(t), ...(EDGE.test(t) ? { wall: "crush" } : {}) });
  if (/\b(mirror(?:s|ed)?|twins?|copies every move|same move|shares? (?:one|a|the same|their) (?:life|soul)|linked)\b/.test(t) || (ONE_LIFE.test(t) && /\b(?:when|if|once) (?:either )?(?:one|either)\b/.test(t))) return line("team", { then: "mirror", who: who || SELF, ...(ONE_LIFE.test(t) ? { life: "one" } : {}) });
  if (/\b(along|carr(y|ies)|brings? .* with it|together|pack|side by side)\b/.test(t) && !/\bback\b/.test(t)) {
    const all = /\b(all|every(one|body|thing)?|both|pieces|pawns|knights|bishops|rooks|queens|passengers|two|three|four|[2-8])\b/.test(t);
    const near = /\b(drops?|sets?|lets?|puts?|leaves?) (\w+ ){0,3}(off|down)\b|\b(gets?) off\b|\bnearest\b|\bwherever\b/.test(t);
    return line("team", { then: "along", who: who || (/another|pack|its kind|same/.test(t) ? SELF : all ? "" : "P"), ...(all ? { many: "all" } : {}), ...(near ? { room: "near" } : {}) });
  }
  if (/\b(swaps?|trades?|switch(es)?|changes?) (its )?(places?|spots?|positions?)\b/.test(t)) return line("team", { then: "swap", who, where: reachIn(t, "anywhere"), often: often ?? "5", ...foes(t), ...withKing(t) });
  if (/\b(freez(e|es|ing)|frozen|stuns?|paraly[sz]es?|traps?|webs?|petrif(y|ies)|turns? .*to (ice|stone))\b/.test(t)) return line("magic", { does: "freeze", who, when, far: reachIn(t, "near"), often: every("5"), ...turnsIn(t), ...onAll(t) });
  if (/\b(shields?|protects?|guards?|armou?rs?)\b/.test(t)) return line("magic", { does: "shield", who, when, far: reachIn(t, "next"), often: every("3"), ...turnsIn(t), ...onAll(t) });
  if (/\b(teleports?|warps?|blinks?|vanish(es)?|appears?|pops? up|flies anywhere)\b/.test(t)) return line("magic", { does: "port", when, far: reachIn(t, "anywhere"), often: every("5") });
  if (/\b(to|on|onto|join(s)?) (my|your|our|its) (side|team|army)\b|\b(converts?|hypnoti[sz]es?|charms?|recruits?|mind control|steals?|possess(es)?|tames?)\b/.test(t))
    return when === "cap" ? line("change", { when: "cap", who: "taken", into: "" }) : line("magic", { does: "turn", who, far: reachIn(t, "near"), often: often ?? "0" });
  if (/\b(brings? .*back|revives?|resurrects?|raises?|reanimates?|returns?)\b/.test(t)) return line("place", { from: lostBy(t), ...(WHERE_FELL.test(t) ? { at: "fell" } : {}), when, what: pick.filter((id) => !(id === "M" && /\blike (?:the |a )?necromancer\b/.test(t))).join(","), far: reachIn(t, "next"), often: every("0") });
  const infect = /\b(bites?|infects?|zombif|makes? more|multipl|turns? (what|whatever|the piece|a piece|pieces|enemies|anything) .*into (another|a|an|more))\b/.test(t);
  if (infect && /\b(tak(es|en)|captur|bites?|infects?|eats?|kills?|into)\b/.test(t)) return line("change", { when: "cap", who: "taken", into: pick[0] ?? SELF });
  if (/\b(turns?|transforms?|changes?|becomes?|morphs?|evolves?|shape\s?shifts?|promotes?|demotes?)\b/.test(t)) {
    const end = /\b(far end|other (side|end)|last (row|rank)|(at|on|reaches|reaching) the end|end of the board|promotes?|across the board)\b/.test(t);
    const took = /\b(what(ever)?|the piece|anything) (it|he|she) (takes|captures|kills|eats|took)\b/.test(t);
    if (end) return line("change", { when: "end", into: who || (/\b(any|every) (other )?piece\b/.test(t) ? BRINGABLE.filter((id) => id !== "P").join(",") : "Q,R,B,N") });
    if (took || when === "cap") return line("change", { when: "cap", who: "self", into: took && !who ? TOOK : who || TOOK });
    if (who) return line("change", { when: "turn", into: who, often: often ?? "1" });
  }
  if (/\b(makes?|creates?|spawns?|summons?|builds?|lays?|places?|puts?|drops?|calls?|gives? birth|duplicates?|clones?)\b/.test(t)) {
    const self = /\b(copy|copies|more|another|clone|itself|duplicates?|clones?|bab(y|ies))\b/.test(t);
    const what = who || (self ? SELF : WALLS.test(t) ? "X" : "");
    if (what) return line("place", { from: "new", when, what, far: reachIn(t, "next"), often: every(who === "P" && (!ring || ring.dir === "fwd") ? "5" : "10"), ...ring, ...(what === SELF && /\bcop(y|ies) (can|could|that can|also|to|do)\b|\bkeeps? (its|their|all) (power|abilit)/.test(t) ? { with: "yes" } : {}) });
  }
  if (/\b(blows? (itself )?up|explod(e|es)|self.?destructs?|kamikaze)\b/.test(t)) return line("attack", { hit: "self", when, often: "0" });
  if (/\b(shoots?|fires?|hits?|strikes?|burns?|blasts?|zaps?|attacks?|snipes?|spits?|breath(es)?|destroys?|kills?|takes?|grabs?|captures?|lightning|bombs?|cannon|laser|arrows?|stings?|smash(es)?)\b/.test(t)) {
    if (/\b(another|second) (piece|enemy|one)\b/.test(t) || (when === "cap" && /\b(again|also)\b/.test(t))) return line("attack", { when: "cap", hit: "pick", who, reach: reachIn(t, "next"), often: often ?? "1" });
    const all = /\b(every|all|everything|everyone|whole|entire)\b/.test(t.replace(/\bevery (other )?(\d+ )?(turns?|time)\b/g, ""));
    if (all && /\b(around|beside|next to|adjacent|surrounding)\b/.test(t) && !/\b(line|row|column)\b/.test(t)) return line("attack", { hit: "blast", when, dir: "all", far: "1-3", often: every("5") });
    const s = squaresIn(t), far = /\b(anywhere|on the board|any enemy)\b/.test(t) ? "board" : s ? `${s[0]}-${s[1]}` : /\b(next to|beside|adjacent)\b/.test(t) ? "1-1" : all || /\b(line|row|column|across|any distance|laser)\b/.test(t) ? "1-" : "1-3";
    const row = all && /\b(line|row|column|file|rank|diagonal|path|way)\b/.test(t);
    // That's how it moves: see `waysIn`.
    if (row && TRAMPLES.test(t) && !/\b(shoots?|fires?|hits?|burns?|zaps?|blasts?|laser|beam)\b/.test(t)) return null;
    if (who && far !== "board" && !row) return line("attack", { hit: "pick", when, who, reach: reachIn(t, "near"), often: every("5") });
    return line("attack", { hit: row ? "line" : all && far !== "board" ? "blast" : "one", when, dir: wayIn(t, row ? "orth" : "all"), far, often: far === "board" ? (often ?? "0") : every(row || far === "1-" ? "3" : "1") });
  }
  return null;
}

/** What a structure does. */
function stillIn(t: string): Line | null {
  if (/\b(further|farther|longer|range)\b/.test(t)) return line("boost", { gain: "far" });
  if (/\b(front)\b/.test(t)) return line("boost", { gain: "front" });
  if (/\b(can'?t be (shot|hit)|from (shots|arrows|fire)|protect|safe|shield|cover)\b/.test(t)) return line("boost", { gain: "shot" });
  if (/\b(swaps?|trades?|switch|teleport|carr(y|ies)|transports?|moves? (my|a|your) pieces?)\b/.test(t)) return line("carry", { who: "mine", far: reachIn(t, "anywhere"), often: restIn(t) ?? "1", ...withKing(t) });
  if (/\b(sides?|flips?|converts?|turns? (enem|piece))\b/.test(t)) return line("flip", { who: /\b(enem(y|ies)|only)\b/.test(t) ? "foes" : "both" });
  if (/\b(block|stop|walk through|pass|go through|in the way|only my|only your|wall|fence|gate|door)\b/.test(t)) return line("block", { who: /\b(only|except|let|lets) (my|mine|your|our|friend)|(my|your|our) (own )?pieces can\b|\b(only|just) (blocks?|stops?)\b|\b(blocks?|stops?) (only|just)\b|\bnot (the enemy|enemies)\b/.test(t) ? "foes" : "all" });
  return null;
}

const lastOf = (lines: Line[], test: (l: Line) => boolean) => lines.reduce((at, l, i) => (test(l) ? i : at), -1);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "a hungry chest that…" → "Hungry Chest" */
function nameIn(text: string): string | undefined {
  const m = text.trim().match(/^(?:i want |i'd like |make (?:me )?|give me |create |can you make )?(?:an?|the|my)\s+((?:[a-z'-]+\s+){0,3}?[a-z'-]+?)\s+(?:that|which|who|whose|with|to|can|made)\b/i)?.[1];
  if (!m || /^(piece|thing|new piece|chess piece|character|structure)$/i.test(m)) return undefined;
  return m.split(/\s+/).map(cap).join(" ").slice(0, 40);
}

/** What still changes on a piece that's there: more, less, or one word of it. */
export interface Was { structure: boolean; lines: Line[]; name?: string }

const CANT = /\b(invisible|hides?|poisons?|heals?|random|dice|flood|water|rows? disappear|time|rewind|undo|coins?|health|hp)\b/;

const CALLED = /\b(?:call it|name it|its name is|rename it(?: to)?)\s+(?:the |an? )?([a-z' -]{2,40}?)\s*(?:[.,!;]|\band\b|\bthen\b|$)/;

/** A wish in plain words, or null when none of it could be read. */
export function readWish(text: string, was?: Was): Spell | null {
  const [size, t] = sizeIn(digits(` ${text.toLowerCase().replace(/\s*\n+\s*/g, ". ").replace(/[’]/g, "'").replace(/\s+/g, " ")} `));
  const name = was ? t.match(CALLED)?.[1]?.split(" ").map(cap).join(" ") : nameIn(text);
  const missing = CANT.test(t) ? text.trim() : undefined;
  // "Call it Frost Dragon and let it freeze an enemy": the name isn't about a Dragon.
  if (was) return change(name ? t.replace(CALLED, " ") : t, was, name, missing, size);

  // What it is stands before "that": a snail that leaves a wall is a snail.
  const structure = STILL.test(t.split(/\b(?:that|which|who|whose)\b/)[0]) && !/\b(moves?|jumps?|slides?|walks?)\b(?! (my|a|your|through|past|over it))/.test(t);
  if (structure) {
    const does = stillIn(t);
    const front = /\b(?:in front of|ahead of) (?:one of )?(?:my|your|a friendly|an own) \b/.test(t);
    if (does) return { name, structure: true, lines: whole([does, ...(front ? [line("stand", { spot: "front" })] : [])], true), missing };
  }
  // What it's called says how it moves only when nothing else does: a war horse, a bishop with a bow.
  const called = t.match(/^ (?:i want |i'd like |make (?:me )?|give me |create )?(?:an?|the|my) ([a-z' -]{2,40}?) (?=(?:that|which|who|whose|with|can)\b)/);
  const [resting, does] = restingIn(called ? t.slice(called[0].length - 1) : t);
  const said = waysIn(does), ways = said.length ? said : called && !resting.length ? LIKE.filter(([r, id]) => id !== "K" && r.test(called[1])).slice(0, 1).flatMap(([, id]) => START_WAYS[id]) : [];
  const lines = abilitiesIn(does).filter((l) => !(l.k === "attack" && said.some((w) => w.v.does === "take")) && !(l.k === "change" && l.v.who === "taken" && said.some((w) => w.v.does === "take")));
  const body = bodyIn(t, size);
  if (!said.length && !lines.length && !resting.length && !body) return missing ? { name, structure: false, lines: whole([], false), missing } : null;
  return { name, structure: false, lines: whole([...(ways.length ? ways : START_WAYS.K), ...resting, ...lines, ...(body ? [body] : [])], false), missing };
}

const BIG_WORDS = "(?:takes? up|taking up|covers?|covering|stands? on|standing on|fills?|occup(?:y|ies|ying)|sits? on|is|big as|size(?: of| is)?|to be|make it) (?:about |exactly |all of )?";
const ON_FOUR = new RegExp(`\\b${BIG_WORDS}(?:an? )?(?:4 (?:squares|spaces|tiles)|2 ?(?:x|×|by) ?2)\\b(?: squares| spaces| tiles)?|\\b2 ?(?:x|×|by) ?2 (?:piece|big|in size)\\b`, "g");
const ON_TWO = new RegExp(`\\b${BIG_WORDS}(?:an? )?(?:2 (?:squares|spaces|tiles)\\b(?! (?:away|from|ahead|to))|(?:1 ?(?:x|×|by) ?2|2 ?(?:x|×|by) ?1)\\b)(?: (?:wide|long|side by side|in a (?:row|line)|squares|spaces|tiles)\\b)*|\\b2 (?:squares|spaces|tiles) (?:wide|long)\\b|\\b2-(?:square|space|tile)s?\\b(?= (?:piece|long|wide))`, "g");
const ON_ONE = /\b(?:back to|takes? up|stands? on|covers?|make it) (?:only |just )?(?:1|a single|a normal) (?:square|space|tile|size)\b/g;
/** How big it is, when a wish says so, and the wish without those words: "takes up 2 squares" is no way to move. */
function sizeIn(t: string): [string | undefined, string] {
  const all = [ON_FOUR, ON_TWO, ON_ONE], [four, two, one] = all.map((r) => t.match(r));
  const size = four ? "square" : two ? (/\b(?:in a line|long|behind|train)\b/.test(t) && !/\b(?:side by side|wide|sideways)\b/.test(t) ? "long" : "wide") : one ? "one" : undefined;
  return [size, size ? all.reduce((s, r) => s.replace(r, " "), t) : t];
}

/** Its size and which way it faces, when a wish says something about them. What it doesn't say stays as it was. */
function bodyIn(t: string, size: string | undefined, was?: Line): Line | undefined {
  const moved = /\bfac(?:es|ing) (?:the (?:way|direction)|where|wherever) (?:it|he|she) (?:last |just )?(?:mov|go|went|walk)/.test(t);
  const turns = /\b(?:rotat(?:e|es|ing)|(?:can|to) (?:turn|spin)(?: (?:it|him|her)(?:self)?)?(?: around| left| right| in place| on the spot|(?= (?:instead|after|a quarter|an eighth|90|45)))|turns? (?:in place|on the spot|around on its square))\b/.test(t);
  const how: Record<string, string> | undefined = !moved && /\b(?:always faces?|can'?t (?:turn|rotate)|(?:doesn'?t|never|no) (?:turns?|rotat\w*))\b/.test(t) ? { how: "ahead" } : moved ? { how: "moved" }
    : turns ? { how: "turn", by: /\b(?:quarter|90)\b/.test(t) ? "2" : /\b(?:eighth|45)\b/.test(t) ? "1" : "any", when: /\bafter (?:it|he|she)? ?mov/.test(t) ? "after" : "instead" } : undefined;
  return how || size ? line("body", { ...was?.v, ...how, ...(size ? { size } : {}) }) : undefined;
}

/** Every ability in a wish. "…and" can join two of them, or belong to one. */
function abilitiesIn(t: string): Line[] {
  // "When it takes a piece, it turns into a Pawn": the first part says when, and does nothing by itself.
  const all = t.replace(/((?:^|[.;]|\band)\s*(?:when|whenever|if|after|once|upon|on|each time|every time|at|before)\b[^.,;]{0,48}),(?=\s+(?:it|he|she|this|the piece)\b)/g, "$1").split(/[.;]|, (?:and|then|but)\b|\band (?:it |then |also |can |also can )+|,(?= (?:it|when|once|every|and)\b)/).map((s) => ` ${s.trim()} `).filter((s) => s.trim());
  const out: Line[] = [];
  let rest = "";
  for (const s of all) {
    const clean = s.replace(/\b(?:moves?|jumps?|walks?|slides?) like (?:an? |the )?[a-z]+(?: and (?:like )?(?:an? |the )?(?:king|queen|rook|bishop|knight|horse|pawn)s?\b)?/g, " ");
    const l = abilityIn(clean);
    if (l) out.push(l);
    // "It burns the whole row, every 3 turns": the second part belongs to the first.
    else if (restIn(s) !== undefined && out.length) { const last = out.pop()!; out.push("often" in last.v ? setPart(last, "often", restIn(s)!) : last); }
    else rest += s;
  }
  if (!out.length) { const l = abilityIn(t); if (l) out.push(l); }
  const seen = new Set<string>(), twins = out.find((l) => l.v.then === "mirror" && l.v.life === "one");
  // "Twins that move alike, and if one is taken so is the other" is one thing.
  return (twins ? out.map((l) => (l.v.then === "mirror" ? twins : l)) : out).filter((l) => { const k = JSON.stringify([l.k, l.v]); return !seen.has(k) && !!seen.add(k); }).filter((l) => powerFrom(l) || l.k === "attack" || l.k === "change").slice(0, MAX_ABILITIES);
}

/** Other words for moving: "it drives up to 3 squares ahead" says how it moves as well. */
const GOES = /\b(?:drives?|rolls?|travels?|rides?|glides?|swims?|charges?|rush(?:es)?|march(?:es)?|advances?|races?|dash(?:es)?|sneaks?|swoops?|floats?|goes|go|fly)\b/g;
/** What a wish says about the things he'd ask. */
export function saidIn(text: string) {
  const t = digits(` ${text.toLowerCase()} `), goes = t.replace(GOES, "moves");
  return { moves: waysIn(goes).length > 0 || LIKE.some(([r]) => r.test(t.split(/\b(?:that|which|who)\b/)[0])), often: restIn(t) !== undefined, far: !!squaresIn(t) || /\b(anywhere|beside|next to|adjacent|around|nearby|in (?:a|the) (?:line|row))\b/.test(t) };
}
/** With what's still open asked back. */
export const withAsks = (s: Spell, text: string): Spell => {
  const asks = s.structure || s.asks ? s.asks : openAsks(s.lines, saidIn(text));
  return asks?.length ? { ...s, asks } : s;
};

function change(t: string, was: Was, name: string | undefined, missing: string | undefined, size?: string): Spell | null {
  let lines = was.lines;
  const same = { name: name ?? undefined, structure: was.structure };
  // "Without room", "drop them off", "don't leave anyone behind": nothing goes unless they name the ability, or only say "drop it".
  const less = t.match(/\b(?:without|drop|lose|stop|don'?t|doesn'?t|shouldn'?t)\b([^.,;]*)/)?.[1];
  const off = /\b(remove|delete|take (away|off)|get rid of|no more)\b/.test(t) || (less !== undefined && (!!abilitiesIn(less).length || /^\s*(?:it|that|this|the ability)?\s*$/.test(less)));
  if (was.structure) {
    const does = stillIn(t);
    if (!does) return name ? { ...same, lines } : missing ? { ...same, lines, missing } : null;
    return { ...same, lines: whole([does, ...lines.filter((l) => !isAbility(l))], true), missing };
  }
  const [resting, left] = off ? [[], t] : restingIn(t);
  const body = bodyIn(t, size, lines.find((l) => l.k === "body"));
  if (body) return { ...same, lines: whole([...lines.filter((l) => l.k !== "body"), body], false), missing };
  const found = abilitiesIn(left), ways = waysIn(left);
  if (off) {
    const l = found[0], i = lastOf(lines, (x) => isAbility(x) && (!l || (x.k === l.k && (l.k !== "magic" || x.v.does === l.v.does))));
    if (i >= 0) return { ...same, lines: lines.filter((_, k) => k !== i) };
  }
  let done = false;
  if (ways.length) {
    const more = /\b(also|too|as well|add|and)\b/.test(t);
    lines = [...(more ? lines.filter(isWay) : []), ...ways, ...lines.filter((l) => !isWay(l))];
    done = true;
  }
  if (resting.length) {
    lines = [...lines.filter(isWay).filter((l) => !resting.some((r) => JSON.stringify({ ...r.v, when: "" }) === JSON.stringify({ ...l.v, when: "" }) && isResting(l))), ...resting, ...lines.filter((l) => !isWay(l))];
    done = true;
  }
  const often = resting.length ? undefined : restIn(t);
  if (found.length) {
    for (const l of found) {
      // "Freeze it for…" on a piece that already freezes changes that one.
      const i = lines.findIndex((x) => x.k === l.k && (l.k === "magic" ? x.v.does === l.v.does : l.k === "team" ? x.v.then === l.v.then : l.k === "change" ? x.v.when === l.v.when : l.k !== "place") && !/\b(also|another|second|too|add)\b/.test(t));
      lines = i >= 0 ? lines.map((x, k) => (k === i ? (often === undefined && "often" in x.v ? tidy({ ...l, v: { ...l.v, often: x.v.often } }) : l) : x)) : [...lines, l];
    }
    done = true;
  } else if (often !== undefined || squaresIn(t) || /\b(anywhere|beside|next to)\b/.test(t)) {
    const i = lastOf(lines, (x) => (isAbility(x) && x.k !== "kept") || (often !== undefined && often !== "1" && isResting(x)));
    if (i >= 0) {
      let l = lines[i];
      if (often !== undefined && isResting(l)) l = setPart(l, "when", often);
      if (often !== undefined && "often" in l.v) l = setPart(l, "often", often);
      const s = squaresIn(t);
      if (isAbility(l) && "far" in l.v && (s || /\b(anywhere|beside|next to)\b/.test(t))) l = setPart(l, "far", l.k === "attack" ? (s ? `${s[0]}-${s[1]}` : /anywhere/.test(t) ? "board" : "1-1") : l.k === "team" ? String(Math.min(3, s?.[1] ?? 1)) : reachIn(t, l.v.far));
      done = JSON.stringify(l) !== JSON.stringify(lines[i]);
      lines = lines.map((x, k) => (k === i ? l : x));
    }
  }
  if (!done && !name) return missing ? { ...same, lines, missing } : null;
  if (abilityCount(lines) > MAX_ABILITIES) return { ...same, lines: was.lines, missing: undefined };
  return { ...same, lines: whole(lines, false), missing };
}
export type { AbilityKind, StructureKind };
