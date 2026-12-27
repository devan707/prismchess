import cover from "@/assets/realms/dark-prism.webp";
import country from "@/assets/realms/country.webp";
import dungeonRaid from "@/assets/realms/dungeon-raid.webp";
import theEscape from "@/assets/realms/the-escape.webp";
import { questOf, type Quest } from "./quests";

// A realm is a story told in several quests, and its map is worked out from the list below alone.
// Add a quest, take one out or change the order, and the path, the fog and the length follow.
// Nothing here is drawn for one place: a quest's picture stands wherever its turn comes.

/** How a quest looks on the map: a see-through picture, made by the camera all of them share. */
export interface MapPicture {
  src: string;
  /** Its width in squares. The country is 8 squares wide. */
  wide: number;
  /** Height for its width. */
  tall: number;
  /** How far down the picture the quest's doorstep is, from 0 to 1. */
  foot: number;
}

/** A quest, or a stretch of the story that isn't told yet, which lies in fog. */
export type Chapter =
  | {
      quest: string;
      picture: MapPicture;
      /** Its square from the left, 0 to 7. Without one, quests take turns left and right. */
      col?: number;
      /** Anyone can play it, whatever they've won. The others open one by one, each on a win in the one before. */
      free?: true;
    }
  | { open: true };

export interface Realm {
  id: string;
  name: string;
  /** One sentence, for a shared link. */
  line: string;
  /** The picture on its card. */
  cover: string;
  /** The picture for a shared link, name included. */
  share: string;
  /** The land under it all. It repeats every 16 rows. */
  country: string;
  story: Chapter[];
}

export const REALMS: Realm[] = [
  {
    id: "dark-prism",
    name: "Dark Prism",
    line: "Win its quests, and light comes back to the prism.",
    cover,
    share: "/covers/dark-prism.jpg",
    country,
    story: [
      { quest: "the-escape", picture: { src: theEscape, wide: 3.6, tall: 578 / 612, foot: 0.965 } },
      { open: true },
      // Free for now: it came out first, and the quests that lead to it aren't made yet.
      { quest: "dungeon-raid", free: true, picture: { src: dungeonRaid, wide: 4.2, tall: 629 / 714, foot: 0.965 } },
    ],
  },
];

// Test copy only: step 5 locks Dungeon Raid, to see how that looks.
if (typeof localStorage !== "undefined" && localStorage.getItem("copy:locked")) for (const c of REALMS[0].story) if ("quest" in c) delete c.free;

export const realmOf = (id: string): Realm | undefined => REALMS.find((r) => r.id === id);

/** The realm's quests in order. One that isn't in the game yet is left off the map. */
export const questsIn = (realm: Pick<Realm, "story">): Quest[] => told(realm.story).flatMap((c) => ("quest" in c ? questOf(c.quest)! : []));
export const isOpen = (realm: Pick<Realm, "story">): boolean => realm.story.some((c) => "open" in c);
const told = (story: Chapter[]) => story.filter((c) => "open" in c || !!questOf(c.quest));

/** The quest to win before this one opens, on any level, or nothing if it's open. A free quest never
 *  holds up the next one, and what somebody has won or begun never closes on them again. */
export function waitsFor(realm: Pick<Realm, "story">, quest: string, won: readonly string[], begun: readonly string[] = []): Quest | undefined {
  if (won.includes(quest) || begun.includes(quest)) return;
  const quests = told(realm.story).filter((c) => "quest" in c);
  const at = quests.findIndex((c) => c.quest === quest);
  if (at < 0 || quests[at].free) return;
  const before = quests.slice(0, at).filter((c) => !c.free).at(-1)?.quest;
  return before && !won.includes(before) ? questOf(before) : undefined;
}

/** The same for a quest's own page. A quest in several realms is open once one of them opens it. */
export function closedBy(quest: string, won: readonly string[], begun: readonly string[] = []): { realm: Realm; first: Quest } | undefined {
  const all = REALMS.filter((r) => questsIn(r).some((q) => q.id === quest)).map((realm) => ({ realm, first: waitsFor(realm, quest, won, begun) }));
  const shut = all.find((x) => x.first);
  return shut && all.every((x) => x.first) ? { realm: shut.realm, first: shut.first! } : undefined;
}

/** The quests with a card of their own on the Play page: the free ones, and any that's in no realm. The rest are on their map. */
export const onTheirOwn = (quests: readonly Quest[]): Quest[] =>
  quests.filter((q) => {
    const places = REALMS.flatMap((r) => r.story.filter((c) => "quest" in c)).filter((c) => c.quest === q.id);
    return !places.length || places.some((c) => c.free);
  });

export const COLS = 8;
/** How tall a square looks for its width, seen from the map's height. */
export const TILT = Math.sin((42 * Math.PI) / 180);

const FIRST = 3; // the first quest's row, counted from the bottom
const APART = 7; // rows from one quest to the next
const MISTY = 2; // and this many more with fog between them
const ABOVE = 5; // rows over the last one, for its picture

export type Square = [col: number, row: number];
export interface Stop { quest: string; picture: MapPicture; col: number; row: number }
export interface RealmMap {
  stops: Stop[];
  /** From each quest's doorstep to the next one's: legs[0] leaves stops[0]. */
  legs: Square[][];
  /** Rows in fog. */
  fog: { from: number; to: number }[];
  rows: number;
}

/** Where everything goes. */
export function mapOf(realm: Pick<Realm, "story">): RealmMap {
  const stops: Stop[] = [], fog: RealmMap["fog"] = [];
  let misty = false;
  for (const c of told(realm.story)) {
    if ("open" in c) { misty = true; continue; }
    const last = stops.at(-1);
    const row = last ? last.row + APART + (misty ? MISTY : 0) : FIRST;
    if (last && misty) fog.push({ from: last.row + 4.3, to: row - 1.6 });
    stops.push({ quest: c.quest, picture: c.picture, row, col: c.col ?? (stops.length % 2 ? 5 : 1) });
    misty = false;
  }
  const top = stops.at(-1)?.row ?? FIRST;
  if (misty && stops.length) fog.push({ from: top + 4.3, to: top + APART });
  return { stops, fog, legs: stops.slice(1).map((to, i) => walk(stops[i], to)), rows: top + ABOVE + (misty ? 3 : 0) };
}

/** A king's walk from one doorstep to the next. It goes up between the two quests, so it never
 *  runs under a name. */
function walk(a: Stop, b: Stop): Square[] {
  const way = b.col === a.col ? (a.col < COLS / 2 ? 1 : -1) : Math.sign(b.col - a.col);
  const lane = Math.max(0, Math.min(COLS - 1, a.col + 2 * way));
  const out: Square[] = [[a.col + way, a.row]];
  for (let r = a.row + 1; r < b.row; r++) out.push([lane, r]);
  const back = Math.sign(b.col - lane);
  for (let c = lane + back; back && (b.col - c) * back > 0; c += back) out.push([c, b.row]);
  return out;
}

/** How much of the realm's prism is lit, from 0 to 1. It never fills while there's more to come. */
export function lightOf(realm: Pick<Realm, "story">, won: readonly string[]): number {
  const quests = questsIn(realm);
  const all = quests.length + (isOpen(realm) ? 1 : 0);
  return all ? quests.filter((q) => won.includes(q.id)).length / all : 0;
}
