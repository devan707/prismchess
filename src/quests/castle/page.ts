import { FONTS } from "@/lib/fonts";
import type { QuestHost } from "@/quests/frame/page";
import { QUEEN_PORTRAITS } from "@/quests/queen-portraits";
import pause from "@/quests/frame/pause.js?raw";
import pauseStyle from "@/quests/frame/pause.css?raw";
import frameStyle from "@/quests/frame/frame.css?raw";
import rooms from "./rooms.html?raw";
import throne from "./throne.html?raw";

// The castle's five stops: two pages of their own, with their own rules, pictures and music in public/castle.
// They hear from the app and answer it through public/castle/bridge.js, the way the other quests do.

const PAGES: Record<string, [folder: string, html: string]> = {
  "the-locked-hall": ["rooms", rooms],
  "the-courtyard": ["rooms", rooms],
  "the-doorkeepers": ["rooms", rooms],
  "the-throne-room": ["throne", throne],
  "the-roof": ["throne", throne],
};

/** Goes up with every change to a file in public/castle, so nobody plays with an old one. */
const VERSION = "10";

export function castlePage(host: QuestHost): string {
  const [folder, html] = PAGES[host.quest], { quest, save, sound, calm, won, levels, records } = host;
  return html
    .replace("$BASE", () => `${window.location.origin}/castle/${folder}/`)
    .replace("$FONTS", () => `<link rel="stylesheet" href="${FONTS}" media="print" onload="this.media='all'"><style>${pauseStyle}</style>`)
    .replace("</head>", () => `<style>${frameStyle}</style></head>`)
    .replace("$PAUSE", () => pause)
    .replace("$HOST", () => JSON.stringify({ quest, save, sound, calm, won, levels, records, portraits: QUEEN_PORTRAITS }).replace(/</g, "\\u003c"))
    .replaceAll("$V", VERSION);
}
