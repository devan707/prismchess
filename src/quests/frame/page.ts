import dungeons from "./dungeons.js?raw";
import engine from "./engine.js?raw";
import game from "./game.js?raw";
import scenes from "./scenes.js?raw";
import style from "./style.css?raw";
import words from "./words.js?raw";
import { FONTS } from "@/lib/fonts";

// The quest's own page, put together for a frame. It stays a page of its own because it brings
// its own look, rules and computer player, and none of that should touch the rest of the app.

const byName = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]));
const art = byName(import.meta.glob<string>("./img/*.webp", { eager: true, query: "?url&no-inline", import: "default" }));
const music = byName(import.meta.glob<string>("./music/*.mp3", { eager: true, query: "?url&no-inline", import: "default" }));
const sfx = byName(
  import.meta.glob<string>("../../assets/sfx/{capture,checkmate,explosion,fire-breath,hit-fire,launch-arrow,lightning,move,raise,sparkle}.mp3", { eager: true, query: "?url&no-inline", import: "default" }),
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
  /** Levels already won. */
  won: string[];
  /** The picture of each level's chest. */
  chests: Record<string, string>;
}

const script = (code: string) => code.replace(/^export /gm, "");

/** In the background, so the board never freezes while the enemies think. */
const WORKER = `${script(engine)}
self.onmessage = e => self.postMessage({ id: e.data.id, move: Dungeon.answer(e.data.quest, e.data.moves, e.data.level) });`;

export function questPage(host: QuestHost): string {
  const all = { ...host, art, sfx, music: ["", ...[1, 2, 3].map((n) => music[`suspense-${n}`]), music.opening], engine: WORKER };
  // Inside a <script>, "</script>" would end it.
  const front = `const HOST = ${JSON.stringify(all).replace(/</g, "\\u003c")};`;
  const css = style.replace(/url\(img\/([\w-]+)\.webp\)/g, (_, n: string) => `url(${art[n]})`);
  const code = [front, engine, dungeons, words, scenes, game].map(script).join("\n").replace("knows = !!(s?.past?.length || s?.over || HOST.won.length)", "knows = !ESCAPE").replace("${SAVE}:intro`", "${SAVE}:intro4`").replace("let v = 0, n = 0, far = 0;", "let v = 0, n = 0, far = 0; if (w.first >= 0 && !has(g, 0)) v -= 1500; if (w.first >= 0 && has(g, 0) && !has(g, w.first)) { const q = cells.find(s => g.b[s] === WAR) ?? -1; if (q >= 0) v -= 150 + (w.via >= 0 && !has(g, w.via) ? dist[THINGS[w.via].s][q] + dist[THINGS[w.first].s][THINGS[w.via].s] + 1 : dist[THINGS[w.first].s][q]) * 45; }") + AUTO;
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

// Test copy only: ?auto=sword or ?auto=archer taps the board by itself, through the same taps a player makes.
const AUTO = `
{ const plan = new URLSearchParams(parent.location.search).get("auto");
  if (plan && ESCAPE) { const seen = new Map(), T = QUEST.things, iS = T.findIndex(t => t.arms), iA = T.findIndex(t => t.frees), hit = s => document.querySelector('#floor [data-s="' + s + '"]').click();
    let m = null, at = -1;
    const go = async () => { for (;;) { await new Promise(r => setTimeout(r, 250));
      if (busy || lesson || G.turn || done() || !$("scene").hidden || $("over").innerHTML) continue;
      if (at !== past.length) { at = past.length; const k = D.key(G); seen.set(k, (seen.get(k) || 0) + 1);
        m = D.dec(D.think(G, { depth: 5, slack: 0, avoid: seen, ...(PATROL ? {} : { eyes: { ...D.W.hero, first: iS, via: plan === "archer" ? iA : -1 } }) }).move); }
      if (m.kind === D.WAIT) { document.getElementById("wait")?.click(); continue; }
      if (step) hit(m.to); else if (sel !== m.from) hit(m.from); else hit(m.mid >= 0 ? m.mid : m.to);
    } }; go(); } }`;

const BODY = `<main id="app">
  <header>
    <h1>$NAME</h1>
    <button id="level" class="pill" aria-haspopup="dialog"></button>
    <button id="again" class="round" aria-label="Restart the level"><svg viewBox="0 0 24 24"><path d="M5 12a7.5 7.5 0 1 0 2.4-5.5M7.8 2.6v4.3h4.3"/></svg></button>
    <button id="menu" class="round" aria-label="Menu" aria-haspopup="dialog"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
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
  <button id="info" aria-haspopup="dialog"></button>
  <div id="lesson" hidden></div>
</main>
<div id="scene" hidden></div>
<div id="over"></div>`;
