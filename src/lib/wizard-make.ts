/** What the Wizard does with an ask, from the wish to an answer he has looked over himself. No server
 *  parts in here, so tests run all of it: `ask` is him, and `look` reads over what he made. */
import { checkGame as readGame, gameAsAnswer, alsoOn, type GameSpell } from "@/game/game-wish";
import { MAX_NEW } from "@/game/limits";
import type { Line } from "@/game/sentences";
import { stepsSaid } from "@/game/spell-extras";
import type { Design } from "@/game/types";
import { againAsk, alike, doubts, fairOnes, gameInWords, judge, judgeAsk, keepOwn, lookedOver, pieceInWords, putBack, reader, STANDS, truthful, saysLittle, readerAsk, theirsOnly, wrongFrom, type Wrong } from "@/game/wish-check";
import { OUR_LINES, oursIn } from "@/game/ours";
import { PIECE_LIBRARY } from "@/game/pieces";
import { blasts, checkSpell, plainChess, type Spell } from "@/game/wish";
import { asking, sayFrom, talkSoFar, type PieceThen, type Turn } from "@/game/wizard-talk";

export type Ask = (prompt: string) => Promise<unknown>;
/** A small one, with words of its own to go by. */
export type Look = (system: string, prompt: string) => Promise<unknown>;
/** Null when nothing came of it. `free` when it changed nothing. */
export type Made<T> = { made: T; free?: boolean } | null;

export interface PieceNow { structure: boolean; lines: Line[]; name?: string; fx?: Record<string, string> }
/** With `fix` the text is what was wrong with his answer to an earlier wish, and `before` what there was before that. */
export interface PieceWish { text: string; was?: PieceNow; past?: Turn<PieceThen>[]; fix?: { wish: string; before?: PieceNow } }
/** The spell is null when he only answered a question. */
export interface PieceMade { spell: Spell | null; say?: string }

/** Whether he has a sentence for all of it. An older ability isn't one. */
export const sayable = (lines: Line[]) => !lines.some((l) => l.k === "kept" || (l.k === "path" && !stepsSaid(l.steps ?? [])));
const hisWay = (lines: Line[]) => lines.map(({ k, v, steps, id }) => (k === "path" ? { k, ...(id?{id}:{}), v: steps!.length > 1 && !steps![0].jumps ? { ...v, between: "block" } : v, steps: stepsSaid(steps!) } : { k, v, ...(id?{id}:{}) }));
const plain = (lines: Line[]) => JSON.stringify(lines.map(({ k, v, steps }) => [k, steps, Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))]));

/** He put nothing of the wish into it. */
const idle = (answer: unknown) => { const p = (answer as { parts?: unknown } | null)?.parts; return Array.isArray(p) && p.every((x) => Array.isArray(x) && x[1] === "nothing"); };
/** What he says he did with the piece's own sentences. */
const claims = (answer: unknown) => { const p = (answer as { parts?: unknown } | null)?.parts; return Array.isArray(p) ? p.flatMap((x) => (Array.isArray(x) && x[1] === "lines" && typeof x[0] === "string" ? [x[0].slice(0, 120)] : [])) : []; };
/** The effects and the picture, by name. */
const showsIn = (s: Spell) => [...Object.entries(s.fx ?? {}).map(([p, v]) => `${p} ${v}`), ...(s.draw ?? s.look ? [`a picture of ${s.draw ?? s.look}`] : [])].join(", ");

/** Looks once, and has what that finds looked over before anybody acts on it. */
const seen = async (look: Look, what: "piece" | "game", asked: string, fits: (w: Wrong) => boolean = () => true) => {
  const wrong = wrongFrom(await look(reader(what), asked)).filter(fits);
  return wrong.length ? fairOnes(await look(judge(what), judgeAsk(asked, wrong)).catch(() => null), wrong) : wrong;
};
/** He stays with it: whether they'd say so too. */
const stays = async (look: Look, what: "piece" | "game", asked: string, wrong: Wrong[]) => fairOnes(await look(judge(what) + STANDS, judgeAsk(asked, wrong)).catch(() => null), wrong);
/** His second answer without the parts that he only took over from what was found: nobody wished for those. */
const theirWords = (answer: unknown, wrong: Wrong[]) => {
  const a = answer as { parts?: unknown } | null;
  return a && Array.isArray(a.parts) ? { ...a, parts: a.parts.filter((p) => !(Array.isArray(p) && p[1] === "nothing" && typeof p[0] === "string" && wrong.some((w) => w.now && alike(w.now, p[0]) && !alike(w.wish, p[0])))) } : answer;
};
/** Everything they said so far. */
const allSaid = (text: string, past: { you: string }[] = [], fix?: { wish: string }) => [text, fix?.wish ?? "", ...past.map((t) => t.you)].join(" ");
/** What the second look goes by: with a fix that's both. */
const both = (text: string, fix?: { wish: string }) => (fix ? `${fix.wish}. That wasn't what they meant, and they say: ${text}` : text);

export async function makePiece({ text, was, past = [], fix }: PieceWish, askHim: Ask, look: Look | null): Promise<Made<PieceMade>> {
  const said = allSaid(text, past, fix), ask: Ask = async (p) => theirsOnly(await askHim(p), said, look);
  const then = past.map((t) => ({ ...t, made: t.made && sayable(t.made.lines) ? { ...t.made, lines: hisWay(t.made.lines) } : undefined }));
  const asHis = (p: PieceNow) => JSON.stringify({ name: p.name, structure: p.structure, lines: hisWay(p.lines), ...(p.fx ? { fx: p.fx } : {}) });
  // What one of our own pieces does, when they name it.
  const like = oursIn(both(text, fix)), its = like && OUR_LINES[like]();
  const known = its && sayable(its) ? `The ${PIECE_LIBRARY[like].name} of this game is: ${JSON.stringify(hisWay(its))}\n` : "";
  const wish = `${talkSoFar(then, "piece")}${known}${!fix || !was ? `${was ? `The piece now: ${asHis(was)}\n` : ""}The player's wish: ${JSON.stringify(text)}` : `${fix.before && sayable(fix.before.lines) ? `The piece before: ${asHis(fix.before)}\n` : ""}The player's wish: ${JSON.stringify(fix.wish)}
You answered with this piece: ${asHis(was)}
That's not what they meant. What they say about it: ${JSON.stringify(text)}
Find what you got wrong, and send the whole piece again, put right.`}`;
  const answer = await ask(wish), say = sayFrom(answer);
  // An empty answer is a no, unless he said something.
  // When nothing they asked for can be made, the piece stays the way it was.
  const whole = new Set<unknown>();
  const read = (a: unknown) => {
    const got = checkSpell(a, was?.lines);
    // Everything he sent is in it. What isn't may be the very thing that's missing.
    if (got && got.lines.length >= ((a as { lines?: unknown[] } | null)?.lines?.length ?? 0)) whole.add(plain(got.lines));
    const s = got && was && !fix ? { ...got, lines: keepOwn(text, got.lines, was.lines) } : got;
    return s?.missing && was?.lines.length && (a as { parts?: unknown[] }).parts?.length && idle(a) ? { ...s, structure: was.structure, lines: was.lines } : s;
  };
  const first = (answer as { lines?: unknown[] } | null)?.lines?.length ? read(answer) : null;
  const same = (s: Spell) => !!was && plain(s.lines) === plain(was.lines), nothing = (s: Spell) => same(s) && !s.missing && !s.look && !s.draw && !s.fx && (!s.name || s.name === was!.name);
  // What was wrong is no question: with a fix he has to make something.
  if (say && !fix && (!first || nothing(first) || (asking(text) && idle(answer) && (!was || same(first))))) return { made: { spell: null, say }, free: true };
  if (!first) return null;
  // Back to one from before: that's the very piece, and the wish doesn't say what it did.
  const back = !same(first) && past.some((t) => t.made && plain(t.made.lines) === plain(first.lines));
  // Only how it looks or sounds was asked for, and that he knows by name: nothing to look over.
  const parts = (answer as { parts?: unknown }).parts, looks = same(first) && !first.missing && !!(first.fx || first.look || first.draw) && Array.isArray(parts) && parts.length > 0 && parts.every((p) => Array.isArray(p) && /^(fx|look|draw|name)$/.test(String(p[1])));
  const kept: Spell & { told?: string } = back || looks || !look ? first : await lookedOver<Spell & { told?: string }>(first, {
    // He says it's done, and nothing changed. It may have been so already, so then the second look decides.
    sure: (s) => { const doubt = doubts(text, s, fix ? [] : was?.lines); return doubt.length || !same(s) || asking(text) ? doubt : claims(answer).slice(0, 1).map((wish) => ({ wish, now: "nothing changed: every line is just as it was" })); },
    look: async (s) => (saysLittle(both(text, fix)) ? [] : seen(look, "piece", readerAsk(both(text, fix), pieceInWords(s), { before: fix ? fix.before && pieceInWords(fix.before) : was && pieceInWords(was), missing: s.missing, shows: showsIn(s) }), (w) => !blasts(w.wish, s.lines))),
    again: async (wrong) => {
      const second = theirWords(await ask(againAsk(wish, answer, pieceInWords(first), wrong)), wrong), spell = read(second);
      // Something of it can't be done with the rest, and it was all there before: then the first one is what he's got.
      if (spell && whole.has(plain(first.lines)) && !whole.has(plain(spell.lines))) return first;
      return spell && { ...spell, told: sayFrom(second) };
    },
    stands: (s, wrong) => (plain(s.lines) === plain(first.lines) && whole.has(plain(s.lines)) ? stays(look, "piece", readerAsk(both(text, fix), pieceInWords(s), { shows: showsIn(s) }), wrong) : null),
  });
  // What he said about a first try that's gone doesn't count.
  const { told, ...made } = "told" in kept ? kept : { ...kept, told: say };
  const spell = was && !fix && !back ? putBack(text, made, was.lines) : made;
  // Nothing changed, so it costs nothing. Also when he says that it can't be done.
  return { made: { spell, ...(told ? { say: told } : {}) }, free: nothing({ ...spell, missing: undefined }) };
}

export interface GameWish { text: string; was?: { design: Design; name: string; about?: string }; past?: Turn[]; fix?: { wish: string } }
/** The answer is his own, for the page to read again with the pictures. Null when he only answered a question. */
export interface GameMade { answer: unknown; missing?: string; say?: string; /** How many pieces he made up for it. */ fresh?: number }

/** `room` is how many new pieces the player's shards pay for. */
export async function makeGame({ text, was, past, fix }: GameWish, askHim: Ask, look: Look | null, room = MAX_NEW): Promise<Made<GameMade>> {
  const checkGame = (raw: unknown): GameSpell | string => {
    const got = readGame(raw, was?.design);
    return typeof got !== "string" && got.fresh > room ? `It has ${got.fresh} new pieces, and the player's shards pay for ${room || "none"}. ${room ? "Keep the ones that matter most, and use" : "Use"} the game's own pieces for the others.` : got;
  };
  const said = allSaid(text, past, fix), ask: Ask = async (p) => theirsOnly(await askHim(p), said, look);
  const now = was && JSON.stringify(gameAsAnswer(was.design, was.name, was.about)), others = was && alsoOn(was.design);
  // What he can't make for that reason is named like anything else he can't do, and the page says why.
  const paid = room >= MAX_NEW ? "" : `\nThe player's shards pay for ${room ? `${room} new ${room === 1 ? "piece" : "pieces"} at most` : "no new pieces"}. ${room ? "When the wish needs more, make the ones that matter most, and use" : "Use"} the game's own pieces for the others. A new piece that the wish asks for and that's left out is done by "nothing" in "parts".`;
  const wish = `${others ? `Also on this board:\n${others}\n` : ""}${talkSoFar(past, "game", 6000)}${now ? `The game now: ${now}\n` : ""}${!fix ? `The player's wish for a game: ${JSON.stringify(text)}${paid}` : `You made this game for the player's wish: ${JSON.stringify(fix.wish)}
That's not what they meant. What they say about it: ${JSON.stringify(text)}
Find what you got wrong, and send the whole game again, put right.`}`;
  let answer = await ask(wish), read = checkGame(answer), tries = 1;
  const say = sayFrom(answer), plainGame = (d: Design) => JSON.stringify(gameAsAnswer(d, ""));
  if (say && !fix && (typeof read === "string" || (was && (!read.missing || (asking(text) && idle(answer))) && plainGame(read.design) === plainGame(was.design)))) return { made: { answer: null, say }, free: true };
  if (typeof read === "string") {
    // An empty answer is a no.
    if (!Object.values(answer ?? {}).some((x) => x !== null)) return null;
    // He gets one chance to put it right.
    answer = await ask(`${wish}\nYou answered: ${JSON.stringify(answer).slice(0, 6000)}\nThat can't be played: ${read} Send the whole game again, put right.`);
    read = checkGame(answer);
    tries--;
  }
  if (typeof read === "string") return null;
  const first: GameSpell & { answer: unknown } = { ...read, answer };
  const tells = (g: { answer: unknown; about?: string }) => [g.about, sayFrom(g.answer)].filter(Boolean).join(" ") || undefined;
  // A short wish leaves the game to him. What he says about it has to be so all the same.
  const found: string[] = [], little = saysLittle(both(text, fix));
  const game = look ? await lookedOver(first, {
    look: async (g) => { const wrong = await seen(look, "game", readerAsk(both(text, fix), gameInWords(g.design), { before: was && !fix ? gameInWords(was.design) : undefined, missing: g.missing, tells: tells(g) }), (w) => !plainChess(w.wish) && ((!!tells(g) && alike(tells(g)!, w.wish)) || !little)); found.push(...wrong.map((w) => w.wish)); return wrong; },
    again: async (wrong) => {
      if (!tries) return null;
      const second = theirWords(await ask(againAsk(wish, answer, gameInWords(first.design), wrong)), wrong), got = checkGame(second);
      return typeof got === "string" ? null : { ...got, answer: second };
    },
    stands: (g, wrong) => (plainGame(g.design) === plainGame(first.design) && !first.missing ? stays(look, "game", readerAsk(both(text, fix), gameInWords(g.design), { tells: tells(g) }), wrong) : null),
  }) : first;
  // What he says about it and isn't so is no part of the wish: he just doesn't say it.
  const his = tells(game), lies = found.filter((x) => x.split(" ").length > 3 && his && alike(his, x) && !alike(both(text, fix), x) && game.missing?.includes(x));
  const missing = lies.reduce((m, x) => m.replace(x, ""), game.missing ?? "").replace(/^(, )+|(, )+$/g, "").replace(/(, ){2,}/g, ", ");
  const told = truthful(sayFrom(game.answer), lies), about = truthful(game.about, lies);
  const sent = lies.length ? { ...(game.answer as object), about: about ?? null, say: told ?? null } : game.answer;
  return { made: { answer: sent, ...(missing ? { missing } : {}), ...(told ? { say: told } : {}), ...(game.fresh ? { fresh: game.fresh } : {}) }, free: !!was && plainGame(game.design) === plainGame(was.design) };
}
