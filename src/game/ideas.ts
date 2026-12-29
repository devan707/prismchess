/**
 * Ideas for a new piece, in a player's own kind of words. The piece maker shows a few by chance each
 * time, so they're never the same. None is a piece the game already has, and the Wizard can make every
 * one of them: `lines` is what he makes when the words weren't changed.
 */
import { line, START_WAYS, type Line } from "./sentences";
import { SELF } from "./powers";
import type { PieceLook } from "@/looks/types";

export interface Idea {
  text: string;
  name: string;
  look: PieceLook;
  structure?: true;
  lines: Line[];
}

const own = (v: Record<string, string>) => line("own", v);
const like = (id: string) => START_WAYS[id];
const step = like("K");
const idea = (text: string, name: string, look: string, lines: Line[]): Idea => ({ text, name, look: { from: "library", id: look }, lines });
/** One that doesn't move: what it does, where it starts and how it falls. */
const still = (text: string, name: string, look: string, does: Line, fall = "side"): Idea =>
  ({ text, name, look: { from: "library", id: look }, structure: true, lines: [does, line("stand"), line("fall", { how: fall })] });

export const IDEAS: Idea[] = [
  // Two pieces together
  { text: "A catapult that throws my pawns", name: "Catapult", look: { from: "set", piece: "TR" }, lines: [...step, line("team", { then: "throw", who: "P", far: "3", often: "3" })] },
  idea("A gorilla that throws my knights over the enemy", "Gorilla", "animals/gorilla", [...step, line("team", { then: "throw", who: "N", far: "3", often: "5" })]),
  idea("A war horse that takes a pawn along when it moves", "War Horse", "medieval-and-war/mounted-knight", [...like("N"), line("team", { then: "along", who: "P" })]),
  idea("A wolf that brings another wolf along when it moves", "Wolf", "animals/wolf", [own({ far: "2" }), line("team", { then: "along", who: SELF })]),
  idea("A two-faced moon whose twin copies every move in a mirror", "Moon", "weird/two-faced-moon", [...like("B"), line("team", { then: "mirror", who: SELF })]),
  idea("A jester that trades places with any of my pieces", "Jester", "medieval-and-war/jester", [...step, line("team", { then: "swap", who: "", where: "anywhere", often: "5" })]),
  idea("A bear that can castle with my rook", "Bear", "animals/bear", [own({ far: "2", dir: "orth" }), line("team", { then: "castle", who: "R" })]),
  // Attacks
  idea("A cannon that hits everything in a line", "Cannon", "medieval-and-war/cannon", [...step, line("attack", { hit: "line", dir: "orth", far: "1-", often: "3" })]),
  idea("A powder keg that blows up everything beside it", "Powder Keg", "medieval-and-war/powder-keg", [...step, line("attack", { hit: "self", often: "0" })]),
  idea("A storm cloud that strikes any enemy on the board, once a game", "Storm Cloud", "weird/storm-cloud", [own({ far: "3", dir: "diag" }), line("attack", { hit: "one", far: "board", often: "0" })]),
  idea("An octopus that grabs a piece up to 3 squares away", "Octopus", "animals/octopus", [...step, line("attack", { hit: "pick", who: "", reach: "near", often: "5" })]),
  idea("A shark that takes a second piece right after the first", "Shark", "animals/shark", [own({ far: "3", dir: "orth" }), line("attack", { when: "cap", hit: "pick", who: "", reach: "next", often: "1" })]),
  idea("A fire pot that burns an enemy and everything around it", "Fire Pot", "medieval-and-war/brazier", [...step, line("attack", { hit: "blast", dir: "all", far: "1-3", often: "5" })]),
  idea("A hedgehog that shoots its spikes diagonally after it moves", "Hedgehog", "animals/hedgehog", [...step, line("attack", { when: "after", hit: "one", dir: "diag", far: "1-2", often: "3" })]),
  // Changes
  idea("A zombie that turns what it takes into another zombie", "Zombie", "medieval-and-war/hooded-stranger", [...step, line("change", { when: "cap", who: "taken", into: SELF })]),
  idea("A hungry chest that becomes a queen when it eats a piece", "Hungry Chest", "weird/hungry-chest", [...step, line("change", { when: "cap", who: "self", into: "Q" })]),
  idea("A caterpillar that becomes a queen at the far end", "Caterpillar", "weird/caterpillar", [own({ far: "2", dir: "fwd" }), own({ dir: "side" }), line("change", { when: "end", into: "Q" })]),
  idea("A treasure chest that turns into a dragon when it's taken", "Treasure Chest", "medieval-and-war/treasure-chest", [...step, line("change", { when: "hit", into: "D" })]),
  idea("A pumpkin that can turn into a rook whenever I want", "Pumpkin", "weird/pumpkin-scarecrow", [...step, line("change", { when: "turn", into: "R", often: "1" })]),
  idea("A knight that becomes a bishop after every capture", "Turncoat", "medieval-and-war/plumed-helmet", [...like("N"), line("change", { when: "cap", who: "self", into: "B" })]),
  // Pieces on the board
  idea("A hare that makes more hares", "Hare", "animals/hare", [own({ far: "x2", jump: "yes" }), line("place", { from: "new", what: SELF, far: "next", often: "10" })]),
  idea("An anvil that makes a new pawn every 5 turns", "Anvil", "medieval-and-war/blacksmith-anvil", [...step, line("place", { from: "new", what: "P", far: "next", often: "5" })]),
  idea("A priest that brings back my queen, once a game", "Priest", "medieval-and-war/priest", [...like("B"), line("place", { from: "lost", what: "Q", far: "next", often: "0" })]),
  idea("A beaver that builds barricades", "Beaver", "animals/beaver", [...step, line("place", { from: "new", what: "X", far: "next", often: "10" })]),
  idea("A peacock that leaves a knight behind when it's taken", "Peacock", "animals/peacock", [own({ far: "3", dir: "diag" }), line("place", { when: "hit", what: "N" })]),
  // Magic
  idea("A spider that freezes enemies 3 squares away", "Spider", "animals/spider", [...step, line("magic", { does: "freeze", far: "near", often: "5" })]),
  idea("A snowman that freezes an enemy beside it before it moves", "Snowman", "christmas/snowman", [...step, line("magic", { when: "before", does: "freeze", far: "next", often: "3" })]),
  idea("A raven that freezes queens from anywhere", "Raven", "animals/raven", [own({ far: "3", dir: "diag" }), line("magic", { does: "freeze", who: "Q", far: "anywhere", often: "10" })]),
  idea("A cobra that turns an enemy to my side, once a game", "Cobra", "animals/cobra", [own({ far: "2", dir: "diag" }), line("magic", { does: "turn", far: "near", often: "0" })]),
  idea("A turtle that shields the piece beside it", "Turtle", "animals/turtle", [...step, line("magic", { does: "shield", far: "next", often: "3" })]),
  idea("A ghost that teleports anywhere every 10 turns", "Ghost", "weird/ghost-lantern", [...step, line("magic", { does: "port", far: "anywhere", often: "10" })]),
  idea("A jack-in-the-box that pops up to 3 squares away", "Jack-in-the-Box", "weird/jack-in-the-box", [own({ dir: "orth" }), line("magic", { does: "port", far: "near", often: "3" })]),
  // Only a new way to move
  idea("A frog that needs a piece to jump over", "Frog", "animals/frog", [...step.map((l) => ({ ...l, v: { ...l.v, does: "move" } })), own({ far: "x2", jump: "need" })]),
  idea("An elephant that jumps exactly 3 squares over anything", "Elephant", "animals/elephant", [own({ far: "x3", jump: "yes" }), own({ does: "move" })]),
  idea("A crab that runs sideways as far as it likes", "Crab", "animals/crab", [own({ far: "any", dir: "side" }), own({ dir: "fwd" }), own({ dir: "back" })]),
  idea("A scorpion that moves forward and stings behind it", "Scorpion", "animals/scorpion", [own({ does: "move", far: "2" }), own({ does: "take", far: "3", dir: "back" })]),
  idea("A crocodile that lunges 3 squares ahead to bite", "Crocodile", "animals/crocodile", [own({ does: "move" }), own({ does: "take", far: "3", dir: "fwd" })]),
  idea("A stag that jumps 3 squares and 1 to the side", "Stag", "animals/stag", [own({ far: "L3" }), own({ does: "move" })]),
  // They don't move
  still("A watchtower that helps my archers shoot further", "Watchtower", "medieval-and-war/watchtower", line("boost", { gain: "far" })),
  still("A gate that only my pieces can walk through", "Gate", "medieval-and-war/castle-gate", line("block", { who: "foes" })),
  still("A wall of spears that keeps my pieces safe from the front", "Spear Wall", "medieval-and-war/spear-wall", line("boost", { gain: "front" })),
  still("A magic well that swaps places with a piece beside it", "Magic Well", "medieval-and-war/stone-well", line("carry", { far: "next", often: "3" })),
  still("A twisted ring that turns only enemies to my side", "Twisted Ring", "weird/twisted-ring", line("flip", { who: "foes" }), "never"),
];

/** A few ideas by chance, each about something else: never two of the same kind, and none from the last time. */
export function someIdeas(n: number, last: string[] = [], roll: () => number = Math.random, structures = false): Idea[] {
  const kind = (i: Idea) => (i.structure && !structures ? "still" : (i.lines.find((l) => l.k !== "own")?.k ?? "own"));
  // There are only a few structures, so one from the last time may come back once the others are there.
  const all = structures ? IDEAS.filter((i) => i.structure) : IDEAS, unseen = all.filter((i) => !last.includes(i.text));
  const pool = structures && unseen.length < n ? all : unseen;
  const out: Idea[] = [];
  while (out.length < n && pool.length) {
    const [pick] = pool.splice(Math.floor(roll() * pool.length), 1);
    if (!out.some((i) => kind(i) === kind(pick))) out.push(pick);
  }
  return out;
}

const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim();
/** The idea whose words these are, unchanged. */
export const ideaFor = (text: string) => IDEAS.find((i) => plain(i.text) === plain(text));
