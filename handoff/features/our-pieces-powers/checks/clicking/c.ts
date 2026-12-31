import { board } from "./lib";
export default async (h: any) => { const { tap, text, start, all, label, say, errors } = h; const b = board(h);
  await start("hand"); await tap("Knight"); await tap("Add another way to move"); await tap("Queen", true);
  await tap(/^Edit this way/, true); await tap(/^When\?/, true); await tap("Every 3 turns");
  await tap("Try it"); say(b.show()); say(b.cell("d2").outerHTML.slice(0, 1500)); say(errors); };
