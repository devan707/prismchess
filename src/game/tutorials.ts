import { isShaped } from "./squares";
import type { Design, PieceDef, PieceId } from "./types";
import { aBoard, pieceLines, rulesInWords, startingIds } from "./explain";
import { pieceCount } from "./placing";
import { PIECE_LIBRARY, STANDARD_PIECE_IDS } from "./pieces";

export interface TutorialSlide {
  title: string;
  body?: string;
  bullets?: string[];
  pieceId?: PieceId;
}

/** The guide to one game. The maker can write it. How pieces move and what the rules
 *  are is added when it's shown (see `shownSlides`), so that part is always right. */
export interface GameTutorial {
  slides: TutorialSlide[];
  generatedBy?: "builtin" | "ai" | "fallback" | "maker";
}

const defIn = (d: Design, id: PieceId): PieceDef | undefined => d.customPieces.find((p) => p.id === id) ?? PIECE_LIBRARY[id];

/** Every piece in the game that isn't one of the normal six, those that wait beside the board too. */
export const specialPieces = (d: Design): PieceDef[] =>
  startingIds(d).filter((id) => !STANDARD_PIECE_IDS.includes(id)).flatMap((id) => defIn(d, id) ?? []);


/** Our own pieces need no words here: their lines are added when it's shown. */
const pieceSlide = (def: PieceDef): TutorialSlide => ({ title: def.name, body: PIECE_LIBRARY[def.id] ? undefined : def.description, pieceId: def.id });

/** The guide the game writes by itself: a start for the maker, and what players get
 *  when nobody writes one. */
export function buildBaseTutorial(opts: { name: string; description: string; design: Design }): GameTutorial {
  const { name, description, design } = opts;
  const special = specialPieces(design), { rules } = design;
  const n = (c: "w" | "b") => pieceCount({ ...design, placements: design.placements.filter((p) => p.color === c) }), pieces = (k: number) => `${k} ${k === 1 ? "piece" : "pieces"}`;
  const slides: TutorialSlide[] = [
    {
      title: `Welcome to ${name}`,
      body: description || `Chess on ${aBoard(design.rows, design.cols)}. ${rules ? "It's won or played in its own way, so the rules come next." : "Take a moment to learn the pieces, then jump in."}`,
    },
    {
      title: "The board",
      body: `You play on ${aBoard(design.rows, design.cols)}${isShaped(design) ? " with squares cut out. Sliding pieces stop at a gap, and jumping pieces go over it" : ""}. ${n("w") === n("b") ? `Each side starts with ${pieces(n("w"))}` : `White starts with ${pieces(n("w"))} and Black with ${pieces(n("b"))}`}, and White moves first.${special.length ? "" : " Every piece moves as in normal chess."}`,
    },
    ...special.map(pieceSlide),
    {
      title: "Tips for new players",
      bullets: [
        "Tap any piece to see where it can move.",
        ...(rules?.lose ? [] : [rules?.royals && !rules.royals.length ? "Bring your pieces toward the center early." : "Bring your pieces toward the center early, and keep your king safe."]),
        ...(special.length ? ["Don't trade a strong special piece for a weaker one without a plan."] : []),
      ],
    },
  ];
  return { slides, generatedBy: "builtin" };
}

/** Keeps a guide in step with its game: a page for every special piece, none for
 *  pieces that have left, and the maker's words as they are. */
export function fitGuide(guide: GameTutorial, design: Design): GameTutorial {
  const special = specialPieces(design);
  const kept = guide.slides.filter((s) => !s.pieceId || PIECE_LIBRARY[s.pieceId] || special.some((p) => p.id === s.pieceId));
  const missing = special.filter((p) => !kept.some((s) => s.pieceId === p.id)).map(pieceSlide);
  if (!missing.length && kept.length === guide.slides.length) return guide;
  // After the last piece, or after the page about the board.
  const after = Math.max(kept.map((s) => !!s.pieceId).lastIndexOf(true) + 1, Math.min(2, kept.length));
  return { ...guide, slides: [...kept.slice(0, after), ...missing, ...kept.slice(after)] };
}

export interface ShownSlide extends TutorialSlide {
  /** Worked out from the game itself, not written by anyone. */
  facts?: string[];
}

/** Pages this game used to write about winning. The rules page says it better. */
const OLD_WIN = /^Capture the enemy King to win\. If the player to move/;

/** What a player reads: the guide, with how each piece moves and a page of rules. */
export function shownSlides(guide: GameTutorial, design: Design): ShownSlide[] {
  const byHand = guide.generatedBy === "maker" || guide.generatedBy === "ai";
  const slides: ShownSlide[] = fitGuide(guide, design).slides
    .filter((s) => !(s.body && OLD_WIN.test(s.body)))
    .map((s) => {
      const facts = s.pieceId ? pieceLines(defIn(design, s.pieceId)) : null;
      if (!facts) return s;
      // A guide that nobody wrote holds our own old text about our own pieces. The lines say it better.
      return s.pieceId && PIECE_LIBRARY[s.pieceId] && !byHand ? { ...s, body: undefined, facts } : { ...s, facts };
    });
  const rules: ShownSlide = { title: "The rules", facts: rulesInWords(design) };
  // Before the tips, which are the last page. A game with rules of its own starts with them.
  const end = design.rules ? Math.min(1, slides.length) : slides.length > 1 ? slides.length - 1 : slides.length;
  return [...slides.slice(0, end), rules, ...slides.slice(end)];
}
