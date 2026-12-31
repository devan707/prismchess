import inTheLockedHall from "@/assets/realms/the-locked-hall.webp";
import inTheCourtyard from "@/assets/realms/the-courtyard.webp";
import inTheDoorkeepers from "@/assets/realms/the-doorkeepers.webp";
import inTheThroneRoom from "@/assets/realms/the-throne-room.webp";
import inTheRoof from "@/assets/realms/the-roof.webp";
import cover from "@/assets/realms/dark-prism.webp";
import title from "@/assets/realms/dark-prism-cover.webp";
import country from "@/assets/realms/country.webp";
import dungeonRaid from "@/assets/realms/dungeon-raid.webp";
import campfire from "@/assets/realms/campfire.webp";
import theEscape from "@/assets/realms/the-escape.webp";
import theGate from "@/assets/realms/the-gate.webp";
import theRoad from "@/assets/realms/the-road.webp";
import { questOf, QUESTS, type Quest } from "./quests";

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

/** A quest, some story between two of them, or a stretch that isn't told yet, which lies in fog. */
export type Chapter =
  | {
      quest: string;
      picture: MapPicture;
      /** Its square from the left, 0 to 7. Without one, quests take turns left and right. */
      col?: number;
      /** Anyone can play it, whatever they've won. The others open one by one, each on a win in the one before. */
      free?: true;
      /** It could once be played without the story, so having played it doesn't mean the story has begun. */
      alone?: true;
      /** The quest that opens it, when it isn't simply the last one before it that isn't free. */
      after?: string;
    }
  | {
      /** Story cards on their own, with nothing to play (frame/tales.js). They come up once the quest before is won, and never hold up the next. */
      tale: string;
      name: string;
      picture: MapPicture;
      col?: number;
    }
  /** Not told yet, so it lies in fog. A name shows in it, if it has one. */
  | { open: true; name?: string };

export interface Realm {
  id: string;
  name: string;
  /** The smaller words under its name. */
  subtitle?: string;
  /** One sentence, for its card and a shared link. */
  line: string;
  /** The picture on its card. */
  cover: string;
  /** The wide one with the name painted on it, for its big card. */
  title: string;
  /** The picture for a shared link, name included. */
  share: string;
  /** The land under it all. It repeats every 16 rows. */
  country: string;
  story: Chapter[];
  /** What came before the first quest. It plays by itself before the map shows for the first time,
   *  and again any time from the foot of the map. */
  beginning?: string;
}

export const REALMS: Realm[] = [
  {
    id: "dark-prism",
    name: "Dark Prism",
    subtitle: "A Fragile Balance",
    line: "Win its quests to bring back its light.",
    cover,
    title,
    share: "/covers/dark-prism.jpg",
    country,
    beginning: "beginning",
    story: [
      { quest: "the-escape", picture: { src: theEscape, wide: 3.6, tall: 578 / 612, foot: 0.965 } },
      { quest: "the-road", picture: { src: theRoad, wide: 3.6, tall: 539 / 600, foot: 0.93 } },
      { tale: "campfire", name: "The campfire", picture: { src: campfire, wide: 1.9, tall: 229 / 340, foot: 0.9 } },
      { quest: "the-gate", picture: { src: theGate, wide: 3.8, tall: 505 / 620, foot: 0.965 } },
      // It came out first, before there was a story around it. Now it waits its turn like the others.
      { quest: "dungeon-raid", alone: true, picture: { src: dungeonRaid, wide: 4.2, tall: 629 / 714, foot: 0.965 } },
      // The map picture is the campfire marker until a journey map picture is chosen.
      { tale: "journey-back", name: "The journey back", picture: { src: campfire, wide: 1.9, tall: 229 / 340, foot: 0.9 } },
      // The castle, from its gate to the roof. It waits for the raid, because the journey back starts there.
      { quest: "the-locked-hall", picture: { src: inTheLockedHall, wide: 3, tall: 1, foot: 0.97 } },
      { quest: "the-courtyard", picture: { src: inTheCourtyard, wide: 3, tall: 1, foot: 0.97 } },
      { quest: "the-doorkeepers", picture: { src: inTheDoorkeepers, wide: 3, tall: 1, foot: 0.97 } },
      { quest: "the-throne-room", picture: { src: inTheThroneRoom, wide: 3, tall: 1, foot: 0.97 } },
      { quest: "the-roof", picture: { src: inTheRoof, wide: 3, tall: 1, foot: 0.97 } },
    ],
  },
];

export const realmOf = (id: string): Realm | undefined => REALMS.find((r) => r.id === id);

/** The realm's quests in order. One that isn't in the game yet is left off the map. */
export const questsIn = (realm: Pick<Realm, "story">): Quest[] => told(realm.story).flatMap((c) => ("quest" in c ? questOf(c.quest)! : []));
/** The realm a quest belongs to, if any. */
export const realmWith = (quest: string): Realm | undefined => REALMS.find((r) => questsIn(r).some((q) => q.id === quest));
export const isOpen = (realm: Pick<Realm, "story">): boolean => realm.story.some((c) => "open" in c);
const told = (story: Chapter[]) => story.filter((c) => !("quest" in c) || !!questOf(c.quest));

/** The quest to win before this one opens, on any level, or nothing if it's open. A free quest never
 *  holds up the next one, and what somebody has won or begun never closes on them again. */
export function waitsFor(realm: Pick<Realm, "story">, quest: string, won: readonly string[], begun: readonly string[] = []): Quest | undefined {
  if (won.includes(quest) || begun.includes(quest)) return;
  const quests = told(realm.story).filter((c) => "quest" in c);
  const at = quests.findIndex((c) => c.quest === quest);
  if (at < 0 || quests[at].free) return;
  const before = quests[at].after ?? quests.slice(0, at).filter((c) => !c.free).at(-1)?.quest;
  return before && !won.includes(before) ? questOf(before) : undefined;
}

/** The same for a quest's own page. A quest in several realms is open once one of them opens it. */
export function closedBy(quest: string, won: readonly string[], begun: readonly string[] = []): { realm: Realm; first: Quest } | undefined {
  const all = REALMS.filter((r) => questsIn(r).some((q) => q.id === quest)).map((realm) => ({ realm, first: waitsFor(realm, quest, won, begun) }));
  const shut = all.find((x) => x.first);
  return shut && all.every((x) => x.first) ? { realm: shut.realm, first: shut.first! } : undefined;
}

/** The quest that brings a tale up: the last one before it. */
export function taleAfter(realm: Pick<Realm, "story">, tale: string): Quest | undefined {
  const story = told(realm.story), before = story.slice(0, story.findIndex((c) => "tale" in c && c.tale === tale));
  const last = before.filter((c) => "quest" in c).at(-1);
  return last && questOf(last.quest);
}

/** Has somebody got into the realm's story? A free quest doesn't count: it can be played without knowing there is one. */
export const storyBegun = (realm: Pick<Realm, "story">, won: readonly string[], begun: readonly string[] = []): boolean =>
  realm.story.some((c) => "quest" in c && !c.free && !c.alone && (won.includes(c.quest) || begun.includes(c.quest)));

const seenAt = (tale: string) => `pc:tale:${tale}`;
/** For a browser that keeps nothing. */
const seenNow = new Set<string>();
/** Has this story come up on this device already? */
export function taleSeen(tale: string): boolean {
  if (seenNow.has(tale)) return true;
  try { return !!localStorage.getItem(seenAt(tale)); } catch { return false; }
}
export function rememberSeen(tale: string) {
  seenNow.add(tale);
  try { localStorage.setItem(seenAt(tale), "1"); } catch { /* storage blocked */ }
}

/** What has a card on the Play page beside the realms: the quests in no realm. The others are on their realm's map. */
export const questsAlone = (): Quest[] => QUESTS.filter((q) => !realmWith(q.id));

export const COLS = 8;
/** How tall a square looks for its width, seen from the map's height. */
export const TILT = Math.sin((42 * Math.PI) / 180);

const FIRST = 3; // the first quest's row, counted from the bottom
const APART = 7; // rows from one quest to the next
const MISTY = 2; // and this many more with fog between them
const ABOVE = 5; // rows over the last one, for its picture
const TALES = 4; // rows more between two quests with some story between them

export type Square = [col: number, row: number];
export interface Stop { quest: string; picture: MapPicture; col: number; row: number }
/** Some story beside the path, between two quests. */
export interface Aside { tale: string; name: string; /** The quest it leads to. */ before: string; picture: MapPicture; col: number; row: number }
export interface RealmMap {
  stops: Stop[];
  tales: Aside[];
  /** From each quest's doorstep to the next one's: legs[0] leaves stops[0]. */
  legs: Square[][];
  /** Rows in fog. */
  fog: { from: number; to: number; name?: string }[];
  rows: number;
}

/** Where everything goes. */
export function mapOf(realm: Pick<Realm, "story">): RealmMap {
  const stops: Stop[] = [], fog: RealmMap["fog"] = [], tales: Aside[] = [];
  let misty = false, name: string | undefined, aside: Extract<Chapter, { tale: string }> | undefined;
  for (const c of told(realm.story)) {
    if ("open" in c) { misty = true; name = c.name; continue; }
    if ("tale" in c) { aside = c; continue; }
    const last = stops.at(-1);
    const row = last ? last.row + APART + (misty ? MISTY : 0) + (aside ? TALES : 0) : FIRST;
    if (last && misty) fog.push({ from: last.row + 4.3, to: row - 1.6, name });
    // Level with the path, on the side of the quest it leads to.
    if (last && aside) tales.push({ tale: aside.tale, name: aside.name, before: c.quest, picture: aside.picture, row: last.row + 5, col: aside.col ?? (last.col < COLS / 2 ? 5 : 1) });
    stops.push({ quest: c.quest, picture: c.picture, row, col: c.col ?? (stops.length % 2 ? 5 : 1) });
    misty = false; name = aside = undefined;
  }
  const top = stops.at(-1)?.row ?? FIRST;
  // A tale after the last quest, before the fog. It comes up once that quest is won.
  if (aside && stops.length) tales.push({ tale: aside.tale, name: aside.name, before: "", picture: aside.picture, row: top + 5, col: stops.at(-1)!.col < COLS / 2 ? 5 : 1 });
  if (misty && stops.length) fog.push({ from: top + 4.3, to: top + APART + (aside ? TALES : 0), name });
  return { stops, tales, fog, legs: stops.slice(1).map((to, i) => walk(stops[i], to)), rows: top + ABOVE + (misty ? 3 : 0) + (aside ? TALES : 0) };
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
