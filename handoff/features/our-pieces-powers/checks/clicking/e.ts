import { board, go, name } from "./lib";
export default async (h: any) => { const { tap, text, start, all, label, say, errors, saved, wait } = h; const b = board(h);
  let got = await start("hand"); await tap("Knight"); await tap("Add an ability"); say(all().map(label).slice(8, 24).join(" | "));
  await tap(/^Place/, true); const list = () => all().map(label).slice(12, 60).filter((x: string) => !/^(Usual tap|Heavy|Hop|Gallop|Wings|Magic sh|Sleigh|Match|Stone|Blade|Bite|Thunder|Expl|Fire$|Magic$|Breaking)/.test(x)).join(" | ");
  say(list()); await tap(/^Where does it go/); say(list()); await tap("Several at once"); say(list()); say(text().match(/Now it .*?(?=Add|Ask)/)?.[0]);
  await tap(/^Where around it/); say(list()); };
