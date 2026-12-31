export default async (h: any) => { const { tap, text, start, all, label, say, errors } = h;
  await start("hand"); say(all().map(label).join(" | ")); await tap("Knight"); say(all().map(label).join(" | ")); say(text().slice(0,1500)); say(errors.slice(0,5)); };
