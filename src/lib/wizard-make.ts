/** What the Wizard does with an ask, from the wish to an answer he has looked over himself. No server
 *  parts in here, so tests run all of it: `ask` is him, and `look` reads over what he made. */
import { checkGame, gameAsAnswer, alsoOn, type GameSpell } from "@/game/game-wish";
import type { Line } from "@/game/sentences";
import { stepsSaid } from "@/game/spell-extras";
import type { Design } from "@/game/types";
import { againAsk, doubts, gameInWords, lookedOver, pieceInWords, reader, saysLittle, readerAsk, wrongFrom } from "@/game/wish-check";
import { checkSpell, type Spell } from "@/game/wish";
import { asking, sayFrom, talkSoFar, type PieceThen, type Turn } from "@/game/wizard-talk";

export type Ask = (prompt: string) => Promise<unknown>;
/** A small one, with words of its own to go by. */
export type Look = (system: string, prompt: string) => Promise<unknown>;
/** Null when nothing came of it. `free` when it changed nothing. */
export type Made<T> = { made: T; free?: boolean } | null;

export interface PieceNow { structure: boolean; lines: Line[]; name?: string; fx?: Record<string, string> }
export interface PieceWish { text: string; was?: PieceNow; past?: Turn<PieceThen>[] }
/** The spell is null when he only answered a question. */
export interface PieceMade { spell: Spell | null; say?: string }

/** Whether he has a sentence for all of it. An older ability isn't one. */
export const sayable = (lines: Line[]) => !lines.some((l) => l.k === "kept" || (l.k === "path" && !stepsSaid(l.steps ?? [])));
const hisWay = (lines: Line[]) => lines.map(({ k, v, steps }) => (k === "path" ? { k, v: steps!.length > 1 && !steps![0].jumps ? { ...v, between: "block" } : v, steps: stepsSaid(steps!) } : { k, v }));
const plain = (lines: Line[]) => JSON.stringify(lines.map(({ k, v, steps }) => [k, steps, Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))]));

/** He put nothing of the wish into it. */
const idle = (answer: unknown) => { const p = (answer as { parts?: unknown } | null)?.parts; return Array.isArray(p) && p.every((x) => Array.isArray(x) && x[1] === "nothing"); };
/** The effects and the picture, by name. */
const showsIn = (s: Spell) => [...Object.entries(s.fx ?? {}).map(([p, v]) => `${p} ${v}`), ...(s.draw ?? s.look ? [`a picture of ${s.draw ?? s.look}`] : [])].join(", ");

export async function makePiece({ text, was, past = [] }: PieceWish, ask: Ask, look: Look | null): Promise<Made<PieceMade>> {
  const then = past.map((t) => ({ ...t, made: t.made && sayable(t.made.lines) ? { ...t.made, lines: hisWay(t.made.lines) } : undefined }));
  const wish = `${talkSoFar(then, "piece")}${was ? `The piece now: ${JSON.stringify({ name: was.name, structure: was.structure, lines: hisWay(was.lines), ...(was.fx ? { fx: was.fx } : {}) })}\n` : ""}The player's wish: ${JSON.stringify(text)}`;
  const answer = await ask(wish), say = sayFrom(answer);
  // An empty answer is a no, unless he said something.
  const first = (answer as { lines?: unknown[] } | null)?.lines?.length ? checkSpell(answer, was?.lines) : null;
  const same = (s: Spell) => !!was && plain(s.lines) === plain(was.lines), nothing = (s: Spell) => same(s) && !s.missing && !s.look && !s.draw && !s.fx && (!s.name || s.name === was!.name);
  if (say && (!first || nothing(first) || (asking(text) && idle(answer) && (!was || same(first))))) return { made: { spell: null, say }, free: true };
  if (!first) return null;
  // Back to one from before: that's the very piece, and the wish doesn't say what it did.
  const back = !same(first) && past.some((t) => t.made && plain(t.made.lines) === plain(first.lines));
  // Only how it looks or sounds was asked for, and that he knows by name: nothing to look over.
  const parts = (answer as { parts?: unknown }).parts, looks = same(first) && !first.missing && !!(first.fx || first.look || first.draw) && Array.isArray(parts) && parts.length > 0 && parts.every((p) => Array.isArray(p) && /^(fx|look|draw|name)$/.test(String(p[1])));
  const kept: Spell & { told?: string } = back || looks || !look ? first : await lookedOver<Spell & { told?: string }>(first, {
    sure: (s) => doubts(text, s, was?.lines),
    look: async (s) => (saysLittle(text) ? [] : wrongFrom(await look(reader("piece"), readerAsk(text, pieceInWords(s), { before: was && pieceInWords(was), missing: s.missing, shows: showsIn(s) })))),
    again: async (wrong) => {
      const second = await ask(againAsk(wish, answer, pieceInWords(first), wrong)), spell = checkSpell(second, was?.lines);
      return spell && { ...spell, told: sayFrom(second) };
    },
  });
  // What he said about a first try that's gone doesn't count.
  const { told, ...spell } = "told" in kept ? kept : { ...kept, told: say };
  // Nothing changed, so it costs nothing.
  return { made: { spell, ...(told ? { say: told } : {}) }, free: nothing(spell) };
}

export interface GameWish { text: string; was?: { design: Design; name: string; about?: string }; past?: Turn[] }
/** The answer is his own, for the page to read again with the pictures. Null when he only answered a question. */
export interface GameMade { answer: unknown; missing?: string; say?: string }

export async function makeGame({ text, was, past }: GameWish, ask: Ask, look: Look | null): Promise<Made<GameMade>> {
  const now = was && JSON.stringify(gameAsAnswer(was.design, was.name, was.about)), others = was && alsoOn(was.design);
  const wish = `${others ? `Also on this board:\n${others}\n` : ""}${talkSoFar(past, "game", 6000)}${now ? `The game now: ${now}\n` : ""}The player's wish for a game: ${JSON.stringify(text)}`;
  let answer = await ask(wish), read = checkGame(answer, was?.design), tries = 1;
  const say = sayFrom(answer), plainGame = (d: Design) => JSON.stringify(gameAsAnswer(d, ""));
  if (say && (typeof read === "string" || (was && (!read.missing || (asking(text) && idle(answer))) && plainGame(read.design) === plainGame(was.design)))) return { made: { answer: null, say }, free: true };
  if (typeof read === "string") {
    // An empty answer is a no.
    if (!Object.values(answer ?? {}).some((x) => x !== null)) return null;
    // He gets one chance to put it right.
    answer = await ask(`${wish}\nYou answered: ${JSON.stringify(answer).slice(0, 6000)}\nThat can't be played: ${read} Send the whole game again, put right.`);
    read = checkGame(answer, was?.design);
    tries--;
  }
  if (typeof read === "string") return null;
  const first: GameSpell & { answer: unknown } = { ...read, answer };
  const game = look && !saysLittle(text) ? await lookedOver(first, {
    look: async (g) => wrongFrom(await look(reader("game"), readerAsk(text, gameInWords(g.design), { before: was && gameInWords(was.design), missing: g.missing }))),
    again: async (wrong) => {
      if (!tries) return null;
      const second = await ask(againAsk(wish, answer, gameInWords(first.design), wrong)), got = checkGame(second, was?.design);
      return typeof got === "string" ? null : { ...got, answer: second };
    },
  }) : first;
  const told = sayFrom(game.answer);
  return { made: { answer: game.answer, ...(game.missing ? { missing: game.missing } : {}), ...(told ? { say: told } : {}) }, free: !!was && !game.missing && plainGame(game.design) === plainGame(was.design) };
}
