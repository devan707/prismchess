import { board, go, name } from "./lib";
export default async (h: any) => { const { tap, text, start, all, label, say, errors, saved, wait, act } = h; let b = board(h);
  const save = async (n: string) => { await name(h, n); await tap("Save", true); const s = all().slice(-6).map(label).join(" | "); await tap(/^Just for me/, true).catch(() => {}); await wait(200); say("SAVE: " + s); };
  let got = await start("hand"); await tap("Knight"); await tap("Add another way to move"); await tap("Queen", true); await tap(/^Edit this way/, true); await tap(/^When\?/, true); await tap("Every 3 turns"); await save("Bouncer"); const one = saved.at(-1);
  got = await start("hand"); await tap("Knight"); await tap("Add an ability"); await tap(/^Place/, true); await tap(/^Where does it go/); await tap("Several at once"); await tap(/^Where around it/); await tap("All around it"); await tap(/^How long does it rest/); say(all().map(label).slice(20,22).join(" | ")); await tap("3 turns");
  await tap("Try it"); say(b.show()); say(all().slice(-7).map(label).join(" | ")); await tap("Summon", true).catch((e: any) => say(String(e).slice(-700))); say(b.show()); say(text().slice(-200)); await b.click("e3"); await wait(400); say(b.show());
  await go(h, b, "d2", "b3"); await go(h, b, "b3", "a5"); await go(h, b, "a5", "b7"); say(all().slice(-7).map(label).join(" | "));
  await tap("Close"); await save("Mother"); say(JSON.stringify(saved.map((x: any) => x.def))); say(errors); };
