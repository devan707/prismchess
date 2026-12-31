export default async (h: any) => { const { tap, text, start, all, label, say, errors } = h;
  await start("hand"); await tap("Knight"); await tap("Add another way to move"); await tap("Queen", true);
  const list = () => all().map(label).filter((x: string) => !/^(Usual tap|Heavy|Hop|Gallop|Wings|Magic sh|Sleigh|Match|Stone|Blade|Bite|Thunder|Expl|Fire$|Magic$|Breaking)/.test(x)).join(" | ");
  say(1, list()); await tap(/^Edit this way/, true); say(2, list()); await tap(/^When\?/, true); say(3, list());
  await tap("Every 3 turns"); say(4, list()); say(text().match(/Set how it moves.*?Animations/)?.[0]);
  await tap("Try it"); say(5, all().slice(-90).map(label).join(" | ")); say(document.querySelector('[role=dialog]')?.textContent?.slice(0,300)); say(errors); };
