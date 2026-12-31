import { board, go, name } from "./lib";
export default async (h: any) => { const { tap, text, start, all, label, say, errors, saved, wait } = h; const b = board(h);
  let got = await start("hand"); await tap("Knight"); await tap("Add another way to move"); await tap("Queen", true);
  await tap(/^Edit this way/, true); await tap(/^When\?/, true); await tap("Every 3 turns");
  await tap("Try it");
  await go(h, b, "d2", "d3"); await go(h, b, "d3", "f2"); await go(h, b, "f2", "e4"); await go(h, b, "e4", "e7"); 
  await tap("Close"); await name(h, "Bouncer"); await tap("Save", true); say(all().slice(-6).map(label).join(" | ")); 
  await tap(/only me|keep it|just for me|to my pieces/i, true).catch((e: any) => say(text().slice(-400)));
  await wait(200); say(JSON.stringify(saved).slice(0, 900), !!got()); say(errors); };
