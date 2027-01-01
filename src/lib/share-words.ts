import { list } from "@/game/explain";

/** What a game or piece says about itself. Everything here comes from the game, so the words never claim more. */
export interface ShareFacts {
  kind: "game" | "piece";
  name: string;
  /** Its maker's own words. */
  about: string;
  rows?: number;
  cols?: number;
  /** Names of the pieces that normal chess doesn't have. */
  pieces?: string[];
  /** Its own rules, a sentence each. */
  rules?: string[];
  /** The one sharing it made it. */
  mine: boolean;
}
export type Place = "reddit" | "discord" | "x";

const plain = (s: string) => s.replace(/\s+/g, " ").trim();
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);
/** The first sentence, which is enough to make someone curious. */
const first = (s: string, n: number) => cut(/^.+?[.!?](?=\s|$)/.exec(plain(s))?.[0] ?? plain(s), n);

/** The board and the pieces in one sentence. Nothing for a normal board with normal pieces. */
function facts({ rows, cols, pieces = [] }: ShareFacts): string {
  const size = rows && cols && !(rows === 8 && cols === 8) ? `on a ${cols}×${rows} board` : "";
  const more = pieces.length > 5 ? `${pieces.length} pieces that aren't in normal chess` : pieces.length ? `${pieces.length === 1 ? "a new piece" : "new pieces"}: ${list(pieces, "and")}` : "";
  if (!size && !more) return "";
  return size ? `It's played ${size}${more ? `, with ${more}` : ""}.` : `It has ${more}.`;
}

/** Ready-made words for one place. The maker can change them before they go anywhere. */
export function shareWords(f: ShareFacts, place: Place, url: string): { title?: string; text: string } {
  const thing = f.kind === "piece" ? "chess piece" : "chess variant", name = plain(f.name);
  const open = f.mine ? `I made a ${thing} called ${name}` : `I found a ${thing} called ${name}`;
  const ask = f.mine ? "What would you change?" : "What do you think of it?";
  const how = f.kind === "piece" ? "You can see how it moves here" : "You can play it in your browser, no account needed";
  if (place === "x") {
    // A link counts for 23 letters there, whatever its length.
    const room = 280 - 23 - open.length - 4, line = room > 20 ? first(f.about, room) : "";
    return { text: [`${open}.`, line].filter(Boolean).join(" ") + `\n${url}` };
  }
  if (place === "discord") return { text: [`**${name}**: ${first(f.about, 200)}`, facts(f), `${ask} ${url}`].filter(Boolean).join("\n") };
  return {
    title: cut(open, 290),
    text: [cut(f.about.trim(), 700), [facts(f), ...(f.rules ?? []).slice(0, 3)].filter(Boolean).join(" "), `${how}: ${url}`, ask].filter(Boolean).join("\n\n"),
  };
}
