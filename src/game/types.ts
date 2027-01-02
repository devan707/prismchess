import type { PieceFx } from "@/fx/types";
import type { PieceLook, VariantArt } from "@/looks/types";

export type Color = "w" | "b";

// Piece identifiers. Built-in:
//   K=King, Q=Queen, R=Rook, B=Bishop, N=Knight, P=Pawn,
//   H=King's Hand, A=Archer, D=Dragon, X=Barricade
// User-defined pieces use "u:<slug>".
export type PieceId = string;

export interface Piece {
  id: PieceId;
  color: Color;
  /** Resurrected enemy under our control. Same movement, ghostly look. */
  undead?: boolean;
  /** Has already been raised by a Necromancer once — cannot leave a corpse
   *  when it dies again (each piece instance is raisable only once). */
  raisedOnce?: boolean;
  /** For a piece with a power: how many of its owner's turns until it's ready, or -1 once it's
   *  used up for good. Left out while it's ready. See powers.ts. */
  wait?: number;
  /** The same for its second and third ability. */
  wait2?: number;
  wait3?: number;
  /** How many more of its owner's turns it can do nothing at all. Left out while it can. */
  frozen?: number;
  /** How many more of its owner's turns nothing can touch it. Left out while something can. */
  shield?: number;
  /** The way it faces, for a piece that turns: see WAYS in facing.ts. Left out while it faces the
   *  other side, as every other piece always does. */
  face?: number;
  /** Which square of a piece on more than one square this is: see big.ts. Left out for any other piece. */
  part?: number;
  /** Its armor broke, on every side and for good. Left out for any other piece. */
  cracked?: true;
}

/** Persistent record of a piece that died on a specific square. Used by
 *  the Necromancer for Spirit View + Resurrection. Corpses do NOT block
 *  movement and are not game objects — purely metadata. */
export interface Corpse {
  square: Square;
  pieceId: PieceId;
  originalOwner: Color;
}

/** `null` is an empty square. A square that was cut out of the board reads as `undefined`, the same
 *  as one past the edge, so `inBoardBounds` answers for both. */
export type Board = (Piece | null)[][];

export interface Square {
  r: number;
  c: number;
}

export interface Offset {
  dr: number;
  dc: number;
}

export interface Leap extends Offset {
  /** Only when a piece stands on one of the squares it passes. */
  over?: true;
  /** Squares on its way that have to be free, counted from where it starts. */
  via?: Offset[];
}

export interface SlideDir extends Offset {
  /** Max steps. Undefined / 0 = unlimited. */
  max?: number;
  /** Lands only on the last of its `max` squares, and only when the ones before it are empty. With a
   *  hop, that is where it lands and the piece it hops over may stand anywhere on the way. */
  exact?: boolean;
  /** Goes only over the first piece in its way: to the square right behind it, on from there as far as
   *  it likes, or right behind an enemy that it takes by jumping over it. Or it doesn't stop at the first
   *  one and takes every enemy in its way. Or its own side never stops it: it goes on past those. */
  hop?: Hop;
  /** Only over a piece of its own side, or of the other. */
  whose?: "mine" | "foes";
}
export type Hop = "behind" | "past" | "take" | "run" | "through";

export interface MovementSpec {
  slides?: SlideDir[];
  leaps?: Leap[];
  /** Sliders that jump pieces in their path (very unusual). */
  slidersJump?: boolean;
}

export interface PieceDef {
  id: PieceId;
  name: string;
  /** Glyph rendered for the piece. */
  glyph: string;
  /** If true, glyph is colored emoji — render with neutral coloring + side ring. */
  emoji?: boolean;
  /** Optional uploaded image URL (PNG 300×300 with transparent background).
   *  When set, takes precedence over `glyph`/`emoji` for rendering. */
  imageUrl?: string;
  /** What the piece wears, for display only. Wins over `imageUrl` and `glyph`.
   *  See docs/looks.md. */
  look?: PieceLook;
  /** Attack animations the maker picked, for display only.
   *  See docs/attack-animations.md. */
  fx?: PieceFx;
  /** Movement (and capture if `capture` not given). Legacy single-pattern. */
  movement?: MovementSpec;
  /** Optional separate capture pattern. */
  capture?: MovementSpec;
  /** v2: list of alternative move options (each with kind + condition).
   *  When present, this takes precedence over `movement`/`capture` for the
   *  generic engine path. */
  options?: import("./customMovement").MoveOption[];
  /** Optional ranged capture (Archer-style). The piece captures an enemy
   *  on a matching square WITHOUT relocating. `timing` is informational
   *  for now ("replace" = instead of a normal move/capture; "before"/"after"
   *  reserved for future multi-action turns). */
  rangedCapture?: {
    spec: MovementSpec;
    timing: "before" | "after" | "replace";
  };
  /** Movement is drawn from its owner's side: up is toward the opponent, for
   *  White and Black alike. Pieces saved before version 1.2 don't have this and
   *  keep moving the way they always did, so older games don't change. */
  facesForward?: true;
  /** How it turns, for one that doesn't always face the other side. See facing.ts. */
  faces?: import("./facing").Faces;
  /** How many squares it stands on, for one with more than one: two side by side, two in a line, or four in
   *  a square. See big.ts. */
  size?: import("./big").Size;
  /** Something it can do instead of moving, such as take any piece once a game. See powers.ts. */
  power?: import("./powers").Power;
  /** What it can do besides moving, as the piece maker saves it now. See `abilitiesOf` in powers.ts,
   *  which reads both. */
  abilities?: import("./powers").Power[];
  /** For a piece that never moves: how it can be taken. Left out: only from the side or behind, as
   *  a Barricade. */
  falls?: "any" | "never";
  /** For a Prism of a player's own: it turns only the other side's pieces. */
  turnsOnly?: "foes";
  /** On the far side of the board it turns into one of these, like a pawn. */
  promotes?: PieceId[];
  /** Special hand-coded behavior. */
  special?: "pawn" | "dragon" | "portal" | "necromancer" | "shapeshifter" | "juggernaut" | "assassin" | "wizard" | "prism" | "archer" | "shadowKnight" | "twinTower";
  /** Royal: loss of all royal pieces of a color = game over. */
  royal?: boolean;
  /** Cannot move; blocks travel; cannot be captured. */
  immobile?: boolean;
  /** Can be a pawn promotion target. */
  canBePromoted?: boolean;
  /** Default reserves (drops) per side when placed in the designer's drop tray. */
  defaultReserve?: number;
  /** From beside the board it goes only right in front of one of its own side's pieces, as a Barricade does. */
  inFront?: true;
  /** Tooltip / explanation. */
  description?: string;
  /** AI-generated technical summary of movement and attacks. Set on save/update. */
  movementSummary?: string;
  /** Marks built-in custom pieces (King's Hand, Archer, Dragon, Barricade). */
  builtinCustom?: boolean;
  /** Manual override for point value (pawn units). Wins over the fixed
   *  table and the estimator when set. */
  pointsOverride?: number;
  /** Players' own pieces that this one can turn into or put on the board, so they're there in every
   *  game it's in. They have no `needs` of their own. */
  needs?: PieceDef[];
}

export type MoveKind =
  | "normal" | "double" | "ep" | "drop"
  | "dragonAttack" | "archerShoot" | "portalSwap" | "resurrect" | "necroRaise"
  | "juggShift" | "juggCharge" | "juggExit"
  | "castle" | "juggCastle" | "handPass" | "handDouble"
  | "shadowLink" | "twinLink"
  | "powerTake" | "powerReturn" | "powerSummon"
  | "powerSwap" | "powerTurn" | "powerTeleport" | "powerFreeze" | "powerShield" | "powerBlast"
  /** An attack that rests, and one that doesn't. */
  | "powerFire" | "volley"
  /** Turns into something by choice, and turns what it takes instead of going there. */
  | "powerBecome" | "bite"
  | "teamCastle" | "teamThrow"
  /** Turns to face another way (`face`) where it stands. */
  | "rotate"
  /** Attacks from where it stands to break the armor of what's on `to`, and takes nothing: see `cracks`. */
  | "crack"
  /** Lands behind the enemy it takes, which stood on `epCapture`. */
  | "jumpTake"
  /** Takes enemies that it goes through on its way: the first is `captured`, the others are in `took`. */
  | "run"
  /** One of two that share one life goes, and the other makes the same move in a mirror (`mate`). What either
   *  of them takes is in `captured` and `took`. */
  | "pair";

export interface Move {
  moveId?: string;
  pathKey?: string;
  /** Null only for drops. */
  from: Square | null;
  to: Square;
  piece: Piece;
  captured?: Piece | null;
  kind?: MoveKind;
  /** Pawn promotion target id (must be canBePromoted). */
  promotion?: PieceId;
  /** Where the taken piece stood, when that isn't `to`: in passing, jumped over, or under another square of a
   *  big piece. */
  epCapture?: Square;
  /** Drop piece id (drops only). */
  dropPieceId?: PieceId;
  /** The piece that a Necromancer or a power puts on the board. */
  resurrectPieceId?: PieceId;
  /** It comes with its own abilities. Otherwise what is put on the board never has any. */
  gifted?: true;
  /** More squares that get the same piece in the same move. */
  more?: Square[];
  /** Original owner of the corpse being raised (for necroRaise). If it
   *  differs from the necromancer's color the result is an undead piece. */
  resurrectOriginalOwner?: Color;
  /** Shapeshifter capture: piece id to transform into (= captured.id). */
  shapeshiftTo?: PieceId;
  /** Juggernaut: enemy pieces trampled during a charge. */
  juggTrampled?: Piece[];
  /** Castling: rook source/destination squares. */
  rookFrom?: Square;
  rookTo?: Square;
  /** Juggernaut castle: original + destination squares of both J halves. */
  juggFrom?: [Square, Square];
  juggTo?: [Square, Square];
  /** Linked-piece partner move (shadowLink / twinLink). */
  partnerFrom?: Square;
  partnerTo?: Square;
  partnerPiece?: Piece;
  partnerCaptured?: Piece | null;
  /** The piece a Portal traded places with. Filled in by `applyMove` in rules.ts, for the list of moves. */
  swappedWith?: Piece;
  /** The piece that a power froze, shielded, turned, threw or traded places with, as it stood before. */
  target?: Piece;
  /** The others that it froze or shielded at the same time. */
  also?: { square: Square; piece: Piece }[];
  /** How many turns a freeze or a shield lasts, when that isn't the usual two. */
  turns?: number;
  /** Which of the piece's abilities was used: its place in `abilitiesOf`. With a plain move, it went
   *  a way that rests, and `rest` is what that ability then waits, as in `Piece.wait`. */
  ability?: number;
  rest?: number;
  /** A piece on more than one square: all the squares it stands on after this move, in the order of `Piece.part`.
   *  `to` is where the square of it on `from` went, or for a train the end that led. */
  cells?: Square[];
  /** What else it landed on or went through, besides `captured`. */
  took?: { square: Square; piece: Piece }[];
  /** The pieces whose armor breaks with this attack, in place of being taken. */
  cracks?: { square: Square; piece: Piece }[];
  /** The way a piece faces after this move: the one that moved or turned, or the one that changed sides. Left
   *  out for whatever always faces the other side. */
  face?: number;
  /** A piece that moves along with this one: a castle, a throw, a piece that comes along. */
  mate?: { from: Square; to: Square };
  /** The others that come along with it at the same time: see `matesOf`. */
  mates?: { from: Square; to: Square }[];
  /** What a taken piece leaves behind. */
  leaves?: { square: Square; piece: Piece }[];
  /** Everything that went in a blast, the piece itself first. With an attack, what it hit besides
   *  the piece on `to`. `falls` is for one that goes only because it shares its life with another. */
  blown?: { square: Square; piece: Piece; falls?: true }[];
  /** The pieces a Prism turned to the other side as this move was played, on their new side.
   *  Filled in there as well. */
  turned?: { square: Square; piece: Piece }[];
}

/** A piece taken in the turn that was just played, and the square it stood on. */
export interface Taken {
  square: Square;
  piece: Piece;
}

export type MoveTargetKind = "move" | "castle" | "attack" | "capture" | "ranged" | "rangedCapture";

export interface MoveTarget {
  square: Square;
  /** A Portal's swap and a Necromancer's raise have marks of their own. */
  kind: MoveTargetKind | "swap" | "raise";
  /** It could shoot here, but the square is empty and it can also walk there: only to move, or to take as well. */
  walks?: "move" | "attack";
}

export type Reserves = Record<PieceId, number>;

export interface GameState {
  /** Opt-in ordered extra actions; pendingUse projects the current entry. */
  pendingActions?: { entries: { use: number; count: number; must: boolean }[]; index: number; remaining: number; moveId?: string };
  board: Board;
  turn: Color;
  history: Move[];
  captured: { w: Piece[]; b: Piece[] };
  /** What the turn that was just played took. Filled in by `applyMove` in rules.ts, so a player
   *  can see what stood there. It decides nothing. */
  taken?: Taken[];
  /** Corpses left on the board (for Necromancer Spirit View + Resurrection). */
  corpses: Corpse[];
  reserves: { w: Reserves; b: Reserves };
  enPassant: Square | null;
  /** Snapshot of the registry used to play this game. */
  registry: Record<PieceId, PieceDef>;
  rows: number;
  cols: number;
  /** When a King's Hand has used its first of two moves this turn, the
   *  square it currently occupies. The same side must then make a second
   *  King-step with that same piece (or pass if no legal step exists)
   *  before the turn flips. */
  pendingHand?: Square | null;
  /** For a player's piece between two steps: which of its abilities may be used now, -1 when it may
   *  still move, or TURN in moves.ts when it may only turn. Left out for a King's Hand. */
  pendingUse?: number;
  /** Piece ids that appeared on the board OR in either side's starting
   *  reserves when the game began. Pawn promotion is restricted to this
   *  set, so you can only promote into pieces actually present in the
   *  starting game. */
  startingPieceIds?: PieceId[];
  /** How often each position has come up in this game, and how often this one
   *  has. Filled in by `applyMove` in rules.ts. The third time is a draw. */
  seen?: Record<string, number>;
  repeats?: number;
  /** Set for normal chess only. Turns on the draw rules that count on it. */
  standard?: true;
  /** Normal chess: moves by either side since a pawn moved or a piece was taken. */
  quietPlies?: number;
  /** What this game does differently, and the squares each side has to get to. */
  rules?: GameRules;
  goals?: { w: Square[]; b: Square[] };
  /** Moves the side to move still has in this turn. Left out where a turn is one move. */
  left?: number;
  /** Checks each side has given, where that counts. */
  checks?: { w: number; b: number };
  /** Sides that started without a king: they play on until they have nothing left. */
  kingless?: { w?: true; b?: true };
}

/** Normal chess has all six. Other variants use the middle three. */
export type Difficulty = "beginner" | "easy" | "medium" | "hard" | "expert" | "master";
/** The levels of the game's own engine, which plays every variant. */
export type VariantDifficulty = Extract<Difficulty, "easy" | "medium" | "hard">;

/** Designer-level configuration. */
export interface Placement {
  r: number;
  c: number;
  pieceId: PieceId;
  color: Color;
}

/** What one square of a board is, when it isn't a plain one. A new kind of square gets a name here,
 *  is read in `initialStateFromDesign`, and is checked in `squaresProblem`. See squares.ts. */
export interface SquareRule {
  r: number;
  c: number;
  /** "gone": cut out of the board. Nothing can stand on it or slide over it.
   *  "goal": a square to get to, in a game that is won that way. */
  is: "gone" | "goal";
  /** Whose goal it is. Everybody's when it's left out. */
  for?: Color;
}

/** What a game does differently from normal chess. Everything here is left out where it's the normal way.
 *  See game-rules.ts. */
export interface GameRules {
  /** The pieces that take the King's place. A side that starts without one plays until it has nothing left. */
  royals?: PieceId[];
  /** Nobody has to answer a check. A king can be taken, and that wins. */
  open?: true;
  /** Whoever has no pieces left wins. */
  lose?: true;
  /** Getting there wins as well: a king, any piece, or one kind. */
  goal?: { who: "king" | "any" | PieceId; where: "far" | "middle" | "marked" };
  /** Giving check this many times wins as well. */
  checks?: number;
  /** What it means to have no move left. A draw when it's left out. */
  stuck?: "loses" | "wins";
  /** Moves in a turn, by side, and how many White has in the very first one. Giving check ends a turn. */
  turns?: { w: number; b: number; first?: number };
  /** Whoever can take has to. */
  mustTake?: true;
  /** What you take is yours to put down later. */
  keep?: true;
  /** What is taken blows up, with what took it and everything around it but pawns. */
  blast?: true;
}

export interface Design {
  rows: number;
  cols: number;
  placements: Placement[];
  /** Squares that aren't plain ones. Left out when there are none. */
  squares?: SquareRule[];
  /** Starting reserves per side, by piece id. */
  reserves: { w: Reserves; b: Reserves };
  /** Pieces defined (or overridden) by the user, keyed by id. */
  customPieces: PieceDef[];
  /** What this game does differently from normal chess. Left out when it's nothing. */
  rules?: GameRules;
  /** Set, board and one-off looks the maker picked. Display only: the rules
   *  and the computer opponent never read it. */
  art?: VariantArt;
}
