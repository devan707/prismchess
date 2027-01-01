/** What a player can choose before the Wizard draws. The first of each is picked already, so nobody
 *  has to choose anything. What he's told about each is in drawing.server.ts. */
export const STYLES = [
  { id: "cartoon", name: "Cartoon" },
  { id: "library", name: "Library" },
  { id: "carved", name: "Carved" },
  { id: "pixel", name: "Pixel" },
  { id: "crystal", name: "Crystal" },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

/** For a piece in one color. The name is also the word he gets. */
export const HUES = [
  { id: "red", hex: "#e34948" },
  { id: "orange", hex: "#ec8a1e" },
  { id: "yellow", hex: "#e8c840" },
  { id: "green", hex: "#2f9e52" },
  { id: "blue", hex: "#1a8bdc" },
  { id: "purple", hex: "#8547d1" },
  { id: "pink", hex: "#e67db2" },
  { id: "brown", hex: "#80583a" },
] as const;
export type HueId = (typeof HUES)[number]["id"];

/** `own`: the colors it has by itself. `sides`: a White piece, and the same figure in Black. */
export type ColorsId = "own" | "sides" | HueId;
export type DrawingLook = { colors: ColorsId; style: StyleId };
export const FIRST_LOOK: DrawingLook = { colors: "own", style: "cartoon" };

/** What he asks when he can't tell what a piece looks like, and answers to tap. */
export type DrawAsk = { q: string; a: string[] };

export const STYLE_IDS = STYLES.map((s) => s.id) as [StyleId, ...StyleId[]];
export const COLORS_IDS = ["own", "sides", ...HUES.map((h) => h.id)] as [ColorsId, ...ColorsId[]];

/** A cover's style is the whole picture's, so covers in the same one look like a set. */
export const COVER_STYLES = [
  { id: "storybook", name: "Storybook" },
  { id: "comic", name: "Comic" },
  { id: "pixel", name: "Pixel" },
  { id: "tabletop", name: "Tabletop" },
] as const;
export type CoverStyle = (typeof COVER_STYLES)[number]["id"];
export const COVER_STYLE_IDS = COVER_STYLES.map((s) => s.id) as [CoverStyle, ...CoverStyle[]];

/** A picture he drew carries what it is in its own address, `data:image/webp;is=white;seal=…;base64,…`,
 *  so it stays with it wherever the picture is kept. The seal is ours: he only goes on with pictures he drew. */
export type DrawnAs = "piece" | "white" | "black";
const MARKS = /^data:image\/(png|webp|jpeg)((?:;[a-z]+=[\w-]+)*);base64,/;
function mark(url: string, name: string): string | null {
  const all = MARKS.exec(url.slice(0, 400))?.[2] ?? "";
  return new RegExp(`;${name}=([\\w-]+)`).exec(all)?.[1] ?? null;
}
export const drawnAs = (url: string): DrawnAs => { const is = mark(url, "is"); return is === "white" || is === "black" ? is : "piece"; };
export const sealOf = (url: string) => mark(url, "seal");
/** Only the library's look is marked: Black to match it has colors of its own. */
export const styleOf = (url: string) => (mark(url, "style") === "library" ? "library" : null);
/** The seal of the White picture that a Black one was made from. */
export const twinOf = (url: string) => mark(url, "of");
export const withMarks = (url: string, marks: Record<string, string>) =>
  url.replace(/;base64,/, `${Object.entries(marks).map(([k, v]) => `;${k}=${v}`).join("")};base64,`);

/** What there is to pick from: every picture once, and a White one together with each of its Black ones. */
export function drawnChoices(made: string[]): { url: string; black?: string }[] {
  const blacks = made.filter((u) => drawnAs(u) === "black");
  return made.filter((u) => drawnAs(u) !== "black").flatMap((url) => {
    const seal = sealOf(url), twins = seal ? blacks.filter((b) => twinOf(b) === seal) : [];
    return twins.length ? twins.map((black) => ({ url, black })) : [{ url }];
  });
}
