/**
 * What the Wizard asks back about a piece, one short question at a time. Every answer to tap carries
 * what it changes, so a tap costs nothing and shows at once.
 */
import { MAX_ABILITIES } from "./powers";
import { abilityCount, isAbility, isResting, isWay, MAX_WAYS, partOf, problemWith, setPart, START_WAYS, STRUCTURE_KINDS, wordsFor, type Line } from "./sentences";

/** A word of one of the sentences: the second "attack" is n 1. */
interface Word { k: Line["k"]; n: number; part: string; value: string }
export interface Answer {
  say: string;
  word?: Word;
  /** In place of how it moves. */
  ways?: Line[];
  /** One more ability, or in a structure what it does instead. */
  add?: Line;
}
export interface Ask<A = Answer> {
  q: string;
  /** The Wizard's own choice. */
  pick: number;
  answers: A[];
}

export const MOST_ASKS = 3;
const MOST_ANSWERS = 4;

const REST = "How long does it rest?";
const at = (lines: Line[], w: Word) => lines.map((l, i) => (l.k === w.k ? i : -1)).filter((i) => i >= 0)[w.n] ?? -1;

/** A structure does one thing. */
const does = (l: Line) => (STRUCTURE_KINDS as readonly string[]).includes(l.k);

/** The sentences with this answer in them, or null when it doesn't fit any more. */
export function answered(lines: Line[], a: Answer): Line[] | null {
  let next = lines;
  if (a.word) {
    const i = at(lines, a.word);
    if (i < 0 || !(a.word.part in lines[i].v)) return null;
    next = lines.map((l, x) => (x === i ? setPart(l, a.word!.part, a.word!.value) : l));
  }
  // How it moves now and then is something it does, whatever way it goes otherwise.
  if (a.ways) next = [...a.ways.slice(0, MAX_WAYS), ...next.filter((l) => !isWay(l) || (isResting(l) && !a.ways!.some(isResting)))];
  if (a.add && does(a.add)) {
    if (!next.some(does)) return null;
    next = next.map((l) => (does(l) ? a.add! : l));
  } else if (a.add) next = abilityCount(next) < MAX_ABILITIES ? [...next, a.add] : next;
  return problemWith(next, false) && problemWith(next, true) ? null : next;
}

/** Which ability a question is about: "When it freezes, how long does it rest?" */
function about(l: Line, ask: string): string {
  const does = l.k === "attack" ? "it attacks" : l.k === "place" && l.v.when !== "hit" ? (l.v.from === "lost" ? "it brings one back" : "it puts one down")
    : l.k === "magic" ? { freeze: "it freezes", shield: "it shields", turn: "it turns one", port: "it teleports" }[l.v.does] : undefined;
  return does ? `When ${does}, ${ask[0].toLowerCase()}${ask.slice(1)}` : ask;
}

/** A question about one word, with the sentence's own answers. */
function aboutWord(lines: Line[], i: number, part: string, values: string[], pick?: string): Ask | null {
  const l = lines[i], info = l && partOf(l, part);
  if (!info?.options && !info?.pick) return null;
  const n = lines.slice(0, i).filter((x) => x.k === l.k).length;
  const answers = [...new Set(values)].flatMap((v): Answer[] => {
    const word = { k: l.k, n, part, value: v };
    if (info.options) return (partOf(setPart(l, part, v), part)?.options ?? []).filter((x) => x.value === v).map((x) => ({ say: x.label, word }));
    const next = setPart(l, part, v), say = wordsFor(next, part);
    return next.v[part] === v && say ? [{ say: say[0].toUpperCase() + say.slice(1), word }] : [];
  }).slice(0, MOST_ANSWERS);
  const mine = answers.findIndex((a) => a.word!.value === (pick ?? l.v[part]));
  return answers.length > 1 ? { q: about(l, part === "often" ? REST : info.ask.replace(/\?.*/, "?")), pick: Math.max(0, mine), answers } : null;
}

export const ASK_WORDS = `"asks": what you'd ask them back, at most ${MOST_ASKS}, the most important first, or []. Only what they left open and what really changes the piece. Nothing they said already. Each is one of
  {"line": index in lines, "part": word, "values": [2 to 4 values], "pick": the value you'd choose}
  {"q": a short question, "about": "moves", "answers": [{"say": one to four words, "lines": [the lines for how it moves]}], "pick": index}
  {"q": a short question, "about": "ability", "answers": [{"say": one to five words, "lines": [one more ability line, or for a structure the line it has instead]}], "pick": index}`;

/** The questions in his answer that hold up. `read` turns raw lines into sentences the rules know. */
export function asksFrom(raw: unknown, lines: Line[], read: (raw: unknown) => Line[]): Ask[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x): Ask[] => {
    const a = x as { line?: unknown; part?: unknown; values?: unknown; pick?: unknown; q?: unknown; about?: unknown; answers?: unknown } | null;
    if (!a || typeof a !== "object") return [];
    if (typeof a.part === "string" && Array.isArray(a.values)) {
      const got = aboutWord(lines, Number(a.line), a.part, a.values.map(String), a.pick === undefined ? undefined : String(a.pick));
      return got ? [got] : [];
    }
    if (typeof a.q !== "string" || !a.q.trim() || !Array.isArray(a.answers) || (a.about !== "moves" && a.about !== "ability")) return [];
    if (a.about === "ability" && !lines.some(does) && abilityCount(lines) >= MAX_ABILITIES) return [];
    const answers = a.answers.flatMap((y): Answer[] => {
      const b = y as { say?: unknown; lines?: unknown } | null;
      if (typeof b?.say !== "string" || !b.say.trim()) return [];
      const its = read(b.lines), ways = its.filter(isWay), add = its.find(isAbility);
      const one: Answer | null = a.about === "moves" ? (ways.length ? { say: b.say.trim().slice(0, 40), ways } : null) : add ? { say: b.say.trim().slice(0, 40), add } : null;
      return one && answered(lines, one) ? [one] : [];
    }).slice(0, MOST_ANSWERS);
    const pick = Math.round(Number(a.pick));
    return answers.length > 1 ? [{ q: a.q.trim().slice(0, 90), pick: pick >= 0 && pick < answers.length ? pick : 0, answers }] : [];
  }).slice(0, MOST_ASKS);
}

/** How it moves now, short enough for a button: "Up to 2, any way". */
function asNow(ways: Line[]): string {
  const [l] = ways, label = (part: string) => partOf(l, part)?.options?.find((o) => o.value === l.v[part])?.label;
  const far = label("far"), dir = label("dir");
  if (ways.length > 1 || !far || l.v.does !== "both" || l.v.when !== "any") return "Keep it as it is";
  return l.v.far.startsWith("L") || !dir ? far : `${far}, ${dir.toLowerCase()}`;
}

/** What's worth asking when he had no questions himself. `said` is what the wish did say. */
export function openAsks(lines: Line[], said: { moves: boolean; often: boolean; far: boolean }): Ask[] {
  const out: (Ask | null)[] = [], plain = lines.filter((x) => isWay(x) && !isResting(x));
  const i = lines.findIndex((l) => isAbility(l) && l.k !== "kept"), l = lines[i];
  if (!said.moves && plain.length) {
    const now = JSON.stringify(plain.map((x) => x.v));
    const like = (id: string, name: string): Answer => ({ say: `Like a ${name}`, ways: START_WAYS[id].map((x) => ({ ...x })) });
    const all = [like("K", "King"), like("N", "Knight"), like("B", "Bishop"), like("R", "Rook")];
    const mine = all.findIndex((a) => JSON.stringify(a.ways!.map((x) => x.v)) === now);
    out.push({ q: "How does it move?", pick: Math.max(0, mine), answers: mine < 0 ? [{ say: asNow(plain), ways: plain }, ...all.slice(0, 3)] : all });
  }
  // What happens when it's taken happens on its own square, and once.
  if (l && l.v.when !== "hit") {
    if (!said.far && l.v.far !== "each" && (l.k === "magic" || l.k === "place")) out.push(aboutWord(lines, i, "far", ["next", "near", "line", "anywhere"]));
    // Something it does every time isn't in need of a rest.
    if (!said.often && l.v.often !== undefined && l.v.often !== "1" && l.v.often !== "first") {
      const usual = ["3", "5", "10", "0"];
      out.push(aboutWord(lines, i, "often", usual.includes(l.v.often) ? usual : [l.v.often, ...usual.slice(1)]));
    }
  }
  return out.filter((a): a is Ask => !!a).slice(0, MOST_ASKS);
}
