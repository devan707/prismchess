import dungeons from "./dungeons.js?raw";
import engine from "./engine.js?raw";
import game from "./game.js?raw";
import pause from "./pause.js?raw";
import pauseStyle from "./pause.css?raw";
import frameStyle from "./frame.css?raw";
import land from "./land.js?raw";
import scenes from "./scenes.js?raw";
import style from "./style.css?raw";
import tale from "./tale.js?raw";
import taleStyle from "./tale.css?raw";
import tales from "./tales.js?raw";
import words from "./words.js?raw";
import { FONTS } from "@/lib/fonts";
import type { QuestRecord } from "@/quests/records";
import { QUEEN_PORTRAITS } from "@/quests/queen-portraits";

// The quest's own page, put together for a frame. It stays a page of its own because it brings
// its own look, rules and computer player, and none of that should touch the rest of the app.

const byName = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]));
const art = { ...byName(import.meta.glob<string>("./img/*.webp", { eager: true, query: "?url&no-inline", import: "default" })), ...QUEEN_PORTRAITS };
const music = byName(import.meta.glob<string>("./music/*.mp3", { eager: true, query: "?url&no-inline", import: "default" }));
/** In the story the Archer is the princess, with a piece of her own. */
const PRINCESS = Object.fromEntries(Object.entries({ arc: "princess", "big-arc": "big-princess", uarc: "uprincess" }).flatMap(([k, own]) => (art[own] ? [[k, art[own]]] : [])));
/** In The Escape and The Road the Warrior wears a torn shirt: he finds his armor after them, at the end of the campfire. */
const TORN: Record<string, string> = { war: art.hero, "war-sword": art["hero-sword"], "who-warrior": art["who-warrior-torn"] };
const UNARMORED = ["the-escape", "the-road"];
/** The sounds only a quest makes. */
const own = byName(import.meta.glob<string>("./sfx/*.mp3", { eager: true, query: "?url&no-inline", import: "default" }));
/** Which loops a quest plays when it has its own; the two dungeons, The Escape and Dungeon Raid, share the dark "suspense" ones (music/<name>-1 to -3; one without a third stage of its own keeps the second). How long they are is `loops` in dungeons.js. */
const TUNES: Record<string, string> = { "the-road": "road", "the-gate": "gate" };
const sfx = byName(
  import.meta.glob<string>("../../assets/sfx/{capture,checkmate,explosion,fire-breath,hit-fire,launch-arrow,lightning,magic-burst,move,raise,sparkle}.mp3", { eager: true, query: "?url&no-inline", import: "default" }),
);

/** How loud each channel is, where 1 is how the quest was made to sound. */
export interface QuestSound { effects: number; music: number }

export interface QuestHost {
  quest: string;
  name: string;
  /** Where the raid is kept on this device. */
  save: string;
  sound: QuestSound;
  /** No movement. */
  calm: boolean;
  /** The levels this quest has, easiest first. */
  levels: readonly string[];
  /** Levels already won. */
  won: string[];
  /** Tries, wins, fewest turns and best time, by level. */
  records: Partial<Record<string, QuestRecord>>;
  /** The picture of each level's chest. */
  chests: Record<string, string>;
  /** With its story cards (tales.js). Dungeon Raid only has them for somebody who came to it through the story. */
  tale: boolean;
}

const script = (code: string) => code.replace(/^import .*$/gm, "").replace(/^export /gm, "");

/** In the background, so the board never freezes while the enemies think. */
const WORKER = `${script(engine)}
self.onmessage = e => self.postMessage({ id: e.data.id, move: Dungeon.answer(e.data.quest, e.data.moves, e.data.level) });`;

export function questPage(host: QuestHost): string {
  const all = { ...host, art: { ...art, ...(host.tale ? PRINCESS : {}), ...(UNARMORED.includes(host.quest) ? TORN : {}) }, sfx: { ...sfx, ...own }, music: ["", ...[1, 2, 3].map((n) => music[`${TUNES[host.quest] ?? "suspense"}-${n}`] ?? music[`${TUNES[host.quest]}-2`]), music.opening], engine: WORKER };
  // Inside a <script>, "</script>" would end it.
  const front = `const HOST = ${JSON.stringify(all).replace(/</g, "\\u003c")};`;
  const css = `${style}\n${taleStyle}\n${pauseStyle}\n${frameStyle}`.replace(/url\(img\/([\w-]+)\.webp\)/g, (_, n: string) => `url(${art[n]})`);
  const code = [front, pause, engine, dungeons, words, land, tales, tale, scenes, game].map(script).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${FONTS}" media="print" onload="this.media='all'">
<style>${css}</style>
</head>
<body>${BODY.replace("$NAME", host.name)}<script>${code}</script></body>
</html>`;
}

const BODY = `<main id="app">
  <header>
    <h1>$NAME</h1>
    <button id="level" class="pill" aria-haspopup="dialog"></button>
    <button id="again" class="round" aria-label="Restart the level"><svg viewBox="0 0 24 24"><path d="M5 12a7.5 7.5 0 1 0 2.4-5.5M7.8 2.6v4.3h4.3"/></svg></button>
    <button id="menu" class="round" aria-label="Pause" aria-haspopup="dialog"><svg viewBox="0 0 24 24"><path d="M8.5 5v14M15.5 5v14" stroke-width="3"/></svg></button>
  </header>
  <p id="say" role="status"></p>
  <div id="fit"><div id="board">
    <div id="floor"></div>
    <div id="men"></div>
    <div class="corner tl"><b id="turns">1</b><span id="turnword">turn</span></div>
    <div class="corner tr"><b id="foes">10</b><span>enemies</span></div>
    <button class="corner bl" id="danger" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg><span>Danger</span></button>
    <button class="corner br" id="back"><svg viewBox="0 0 24 24"><path d="M9 6 4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3"/></svg><span>Take back</span><em id="left"></em></button>
  </div></div>
  <div id="foot"><button id="info" aria-haspopup="dialog" aria-label="More about this"></button><button id="power" hidden></button></div>
  <div id="lesson" hidden></div>
</main>
<div id="scene" hidden></div>
<div id="over"></div>`;
