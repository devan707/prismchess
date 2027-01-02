/** What a piece can get, as the maker offers it: things somebody has in mind ("it bursts into flames"), each
 *  one a sentence that's filled in already and can be changed. */
import { MAX_ABILITIES, SELF, TOOK } from "@/game/powers";
import { abilityCount, isWay, line, type Line } from "@/game/sentences";

export type Shelf = "attacks" | "abilities";
/** What a picture on its button shows: see Tiles. */
export type IdeaIcon = "swords" | "after" | "burst" | "line" | "bomb" | "again" | "pick" | "freeze" | "shield" | "turn" | "port" | "place" | "back" | "change" | "swap" | "castle" | "throw" | "pull" | "along" | "mirror" | "armor" | "go";
export interface Idea {
  id: string;
  shelf: Shelf;
  name: string;
  line: string;
  icon: IdeaIcon;
  make: () => Line;
  /** Also offered as what comes next after one move. `make` gets these words then. */
  then?: Record<string, string>;
}

export const IDEAS: Idea[] = [
  { id: "shot", shelf: "attacks", name: "Hit from afar", line: "Without moving", icon: "swords", make: () => line("attack", { dir: "all" }) },
  { id: "strike", shelf: "attacks", name: "Hit after moving", line: "From the square it lands on", icon: "after", make: () => line("attack", { when: "after", dir: "diag", far: "1-1" }), then: {} },
  { id: "burst", shelf: "attacks", name: "Burst all around", line: "Flames take everyone near it", icon: "burst", make: () => line("attack", { when: "after", hit: "ring", far: "1-1" }), then: {} },
  { id: "line", shelf: "attacks", name: "Hit a whole line", line: "Every enemy in it", icon: "line", make: () => line("attack", { hit: "line", far: "1-", often: "3" }), then: { when: "after" } },
  { id: "bomb", shelf: "attacks", name: "Throw a bomb", line: "An enemy and all beside it", icon: "bomb", make: () => line("attack", { hit: "blast", far: "1-3", often: "3" }), then: { when: "after" } },
  { id: "takes-again", shelf: "attacks", name: "Take again", line: "After it takes a piece", icon: "again", make: () => line("again"), then: {} },
  { id: "self", shelf: "attacks", name: "Blow itself up", line: "With everything beside it", icon: "burst", make: () => line("attack", { hit: "self", often: "0" }) },
  { id: "last", shelf: "attacks", name: "Last revenge", line: "Blows up when it's taken", icon: "bomb", make: () => line("attack", { when: "hit", hit: "self" }) },
  { id: "pick", shelf: "attacks", name: "Take any piece", line: "You pick, once a game", icon: "pick", make: () => line("attack", { hit: "pick", reach: "anywhere", often: "0" }) },

  { id: "again", shelf: "abilities", name: "Move again", line: "An extra move in the same turn", icon: "go", make: () => line("again", { when: "after", next: "any" }), then: {} },
  { id: "freeze", shelf: "abilities", name: "Freeze", line: "An enemy can't move", icon: "freeze", make: () => line("magic", { does: "freeze" }), then: { when: "after" } },
  { id: "shield", shelf: "abilities", name: "Shield", line: "A friend can't be taken", icon: "shield", make: () => line("magic", { does: "shield" }), then: { when: "after" } },
  { id: "armor", shelf: "abilities", name: "Armor", line: "Safe from some sides", icon: "armor", make: () => line("guard") },
  { id: "port", shelf: "abilities", name: "Teleport", line: "To any empty square in reach", icon: "port", make: () => line("magic", { does: "port", far: "anywhere" }), then: { when: "after" } },
  { id: "turn", shelf: "abilities", name: "Win over", line: "An enemy joins your side", icon: "turn", make: () => line("magic", { does: "turn", often: "0" }), then: { when: "after" } },
  { id: "change", shelf: "abilities", name: "Transform", line: "Into what it takes, or others", icon: "change", make: () => line("change", { when: "cap", who: "self", into: TOOK }), then: {} },
  { id: "place", shelf: "abilities", name: "Summon", line: "Put down new pieces", icon: "place", make: () => line("place"), then: { when: "after" } },
  { id: "back", shelf: "abilities", name: "Bring back", line: "A piece you lost", icon: "back", make: () => line("place", { from: "lost", what: "" }), then: { when: "after" } },
  { id: "swap", shelf: "abilities", name: "Trade places", line: "With another piece", icon: "swap", make: () => line("team", { then: "swap" }) },
  { id: "throw", shelf: "abilities", name: "Throw or push", line: "The piece beside it", icon: "throw", make: () => line("team", { then: "throw", whose: "foes" }) },
  { id: "pull", shelf: "abilities", name: "Pull closer", line: "A piece in line with it", icon: "pull", make: () => line("team", { then: "pull" }) },
  { id: "along", shelf: "abilities", name: "Carry along", line: "Takes a friend with it", icon: "along", make: () => line("team", { then: "along" }) },
  { id: "castle", shelf: "abilities", name: "Castle", line: "Like a King and Rook", icon: "castle", make: () => line("team", { then: "castle" }) },
  { id: "mirror", shelf: "abilities", name: "Twin", line: "Moves in a mirror with it", icon: "mirror", make: () => line("team", { then: "mirror", who: SELF }) },
];

/** On which tab a line of a piece is. */
export const shelfOf = (l: Line): "moves" | "body" | Shelf =>
  isWay(l) ? "moves" : l.k === "body" ? "body" : l.k === "attack" || (l.k === "again" && l.v.next === "take") || (l.k === "kept" && ["fire", "blast", "burst", "take"].includes(l.raw?.does ?? "")) ? "attacks" : "abilities";

/** What a line is called on its card, close to the button it came from. */
export function titleOf(l: Line): string | undefined {
  const v = l.v;
  if (l.k === "attack") return v.when === "hit" ? "Last revenge" : v.hit === "self" ? "Blow itself up" : v.hit === "ring" ? "Burst all around" : v.hit === "line" ? "Hit a whole line" : v.hit === "blast" ? "Bomb" : v.hit === "pick" ? "Take any piece" : v.when === "after" || v.when === "cap" ? "Hit after moving" : "Hit from afar";
  if (l.k === "again") return v.next === "take" ? "Take again" : "Move again";
  if (l.k === "magic") return { freeze: "Freeze", shield: "Shield", turn: "Win over", port: "Teleport" }[v.does];
  if (l.k === "change") return "Transform";
  if (l.k === "place") return v.from === "new" ? "Summon" : "Bring back";
  if (l.k === "team") return { castle: "Castle", along: "Carry along", swap: "Trade places", throw: "Throw or push", pull: "Pull closer", mirror: "Twin" }[v.then];
  return undefined;
}

/** What goes on in the same turn, one after another. */
export const isNext = (l: Line) => ["attack", "again", "magic", "place"].includes(l.k) && (l.v.when === "after" || l.v.when === "cap");
/** With more than one of those, each needs its turn. By itself, one has none, as it always was. */
export function inOrder(lines: Line[]): Line[] {
  const next = lines.filter(isNext);
  if (next.length < 2) return lines;
  let n = Math.max(0, ...next.map((l) => +(l.v.order || 0)));
  return lines.map((l) => (isNext(l) && !l.v.order ? { ...l, v: { ...l.v, order: String(Math.min(3, ++n)) } } : l));
}

export const lastWay = (lines: Line[]): number => lines.reduce((at, l, i) => (isWay(l) ? i : at), -1);
/** "Then it makes move 2": an extra move that only goes one way says which. */
export const nextWords = (l: Line, lines: Line[]): string | undefined => {
  const n = l.k === "again" && l.v.use ? lines.filter(isWay).findIndex((w) => l.v.use.split(",").includes(w.id ?? "")) + 1 : 0;
  return n ? `Then it ${l.v.must === "yes" ? "makes" : "can make"} move ${n}, in the same turn.` : undefined;
};
/** The first free name for a way to move. */
export const freeId = (lines: Line[]): string => {
  const taken = new Set(lines.map((l) => l.id));
  let n = 1;
  while (taken.has(`move-${n}`)) n++;
  return `move-${n}`;
};

/** A piece with an idea added, for every move or right after one of them. Null when there's no room. */
export function withIdea(lines: Line[], idea: Idea, after?: string): Line[] | null {
  if (abilityCount(lines) >= MAX_ABILITIES) return null;
  const made = idea.make(), its: Line = after && idea.then ? { ...made, v: { ...made.v, ...idea.then, moveIds: after } } : made;
  return inOrder([...lines, its]);
}
/** A move of another kind right after this one, in the same turn: "then it jumps to the side". */
export function withNextMove(lines: Line[], after: string): Line[] | null {
  if (abilityCount(lines) >= MAX_ABILITIES) return null;
  const id = freeId(lines), at = lastWay(lines) + 1;
  return inOrder([...lines.slice(0, at), { ...line("own", { dir: "side", when: "then" }), id }, ...lines.slice(at), line("again", { when: "after", next: "any", moveIds: after, use: id })]);
}
