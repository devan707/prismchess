import { afterEach, expect, test } from "bun:test";
import { artUrlForPath, BLACK_ART, cleanPieceArt, isBlackArt, isOwnArtUrl } from "../src/lib/art-url";
import { COLORS_IDS, drawnAs, drawnChoices, FIRST_LOOK, HUES, sealOf, STYLES, twinOf, withMarks } from "../src/lib/drawing-looks";
import { drawBlackOf, drawingAsk, drawnPicture, drawOne, isSealed, sealed } from "../src/lib/drawing.server";
import { KEEP_DRAWN, withDrawn } from "../src/lib/drawn-pictures";
import { clearDrawing, frameBox, lightEdge, sameView, STAND, standView } from "../src/lib/image-edit";
import { isOwnPicture } from "../src/looks/resolve";

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const answers = (body: unknown, status = 200) => {
  const sent: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => { sent.push({ url, init }); return Response.json(body, { status }); }) as unknown as typeof fetch;
  return sent;
};

test("he asks for one see-through picture at the quality the price is made for", async () => {
  const sent = answers({ data: [{ b64_json: "UklGRabc" }] });
  expect(await drawOne("secret", 'a "steam" train', 0)).toBe("data:image/webp;base64,UklGRabc");
  expect(sent.map((s) => s.url)).toEqual(["https://ai.gateway.lovable.dev/v1/images/generations"]);
  const body = JSON.parse(String(sent[0].init.body));
  expect(body).toMatchObject({ model: "openai/gpt-image-2.5-flare", quality: "low", background: "transparent", output_format: "webp", size: "1024x1024", n: 1 });
  expect(body.prompt).toContain('The player\'s words: "a \\"steam\\" train"');
  expect(body.prompt).not.toContain("magenta");
});

test("the second picture is asked to look different", () => {
  expect(drawingAsk("a frog", 0).prompt).not.toContain("clearly different");
  expect(drawingAsk("a frog", 1).prompt).toContain("clearly different");
});

test("an answer without a picture is no picture, and a refusal is an error", async () => {
  for (const nothing of [null, {}, { data: [] }, { data: [{ url: "https://x/y.png" }] }, { data: [{ b64_json: "PHN2Zz4=" }] }]) expect(drawnPicture(nothing)).toBeNull();
  expect(drawnPicture({ data: [{ b64_json: "iVBORw0" }] })).toBe("data:image/png;base64,iVBORw0");
  answers({ error: "no" }, 402);
  await expect(drawOne("secret", "a frog", 0)).rejects.toThrow("draw 402");
});

test("a see-through drawing is left as it is, so a black outline stays", () => {
  const data = new Uint8ClampedArray(20 * 20 * 4);
  for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) data.set([10, 10, 10, 254], (y * 20 + x) * 4);
  expect([...clearDrawing({ width: 20, height: 20, data }).data]).toEqual([...data]);
});

test("every drawing is as tall as the next and stands on the same line, wherever he drew it", () => {
  const src = { width: 900, height: 900 };
  for (const box of [{ x: 230, y: 25, w: 440, h: 850 }, { x: 400, y: 300, w: 90, h: 300 }, { x: 10, y: 100, w: 500, h: 520 }]) {
    const f = frameBox(src, 1, standView(src, box));
    expect(box.h / f.h).toBeCloseTo(STAND.height);
    expect((box.y + box.h - f.y) / f.h).toBeCloseTo(STAND.line);
    expect((box.x + box.w / 2 - f.x) / f.w).toBeCloseTo(0.5);
  }
  // A wide one fits from side to side, and stands on the same line.
  const wide = { x: 50, y: 300, w: 800, h: 300 }, f = frameBox(src, 1, standView(src, wide));
  expect(wide.w / f.w).toBeCloseTo(STAND.width);
  expect((wide.y + wide.h - f.y) / f.h).toBeCloseTo(STAND.line);
});

const PIC = "data:image/webp;base64,UklGRabc", WEBP = Buffer.from("RIFF not really a picture").toString("base64");

test("a player who picks nothing gets what he drew before, and each choice says something else", () => {
  expect(drawingAsk("a frog", 0)).toEqual(drawingAsk("a frog", 0, FIRST_LOOK));
  const all = COLORS_IDS.flatMap((colors) => STYLES.map((s) => drawingAsk("a frog", 0, { colors, style: s.id }).prompt));
  expect(new Set(all).size).toBe((HUES.length + 2) * STYLES.length);
  for (const p of all) {
    expect(p).toContain("fully see-through");
    expect(p).toContain("no hate symbols");
    expect(p).toContain("low, flat, plain round stand");
    expect(p).not.toContain("undefined");
  }
  expect(drawingAsk("a frog", 0, { colors: "purple", style: "cartoon" }).prompt).toContain("only shades of purple");
});

test("Black is made from the White picture itself, so it's the same figure", async () => {
  const sent = answers({ data: [{ b64_json: "UklGRnew" }] });
  expect(await drawBlackOf("secret", `data:image/webp;is=white;seal=ab;base64,${WEBP}`)).toBe("data:image/webp;base64,UklGRnew");
  expect(sent[0].url).toBe("https://ai.gateway.lovable.dev/v1/images/edits");
  // The boundary between the parts comes with the form, so no type is set by hand.
  expect(Object.keys(sent[0].init.headers as object)).not.toContain("Content-Type");
  const form = sent[0].init.body as FormData, image = form.get("image") as File;
  expect(form.get("model")).toBe("openai/gpt-image-2.5-flare");
  expect(form.get("quality")).toBe("low");
  expect([image.name, image.type, await image.text()]).toEqual(["white.webp", "image/webp", "RIFF not really a picture"]);
  expect(await drawBlackOf("secret", "https://x.test/a.png")).toBeNull();
});

test("he only goes on with a picture he drew", async () => {
  const url = await sealed(PIC, { is: "white" });
  expect(drawnAs(url)).toBe("white");
  expect(await isSealed(url)).toBe(true);
  expect(isOwnPicture(url)).toBe(true);
  expect(await isSealed(PIC)).toBe(false);
  expect(await isSealed(url.replace("UklGRabc", "UklGRabd"))).toBe(false);
  expect(await isSealed(withMarks(PIC, { seal: "0".repeat(32) }))).toBe(false);
  // Something that only looks like a mark, inside the picture, isn't one.
  expect(sealOf("data:image/webp;base64,;seal=ab;base64,")).toBeNull();
});

test("a White one and its Black one are one thing to pick, and are kept together", async () => {
  const white = await sealed("data:image/webp;base64,UklGRw", { is: "white" }), other = await sealed("data:image/webp;base64,UklGRo", { is: "white" });
  const black = await sealed("data:image/webp;base64,UklGRb", { is: "black", of: sealOf(white)! });
  expect(twinOf(black)).toBe(sealOf(white));
  expect(drawnChoices([white, black, other, PIC])).toEqual([{ url: white, black }, { url: other }, { url: PIC }]);
  // A Black one whose White one is gone is nothing to pick.
  expect(drawnChoices([black])).toEqual([]);
  const many = Array.from({ length: KEEP_DRAWN - 1 }, (_, i) => `old${i}`);
  const kept = withDrawn([white, black], [...many, white]);
  expect(kept.slice(0, 2)).toEqual([white, black]);
  expect(kept.length).toBe(KEEP_DRAWN);
  expect(kept.filter((u) => u === white).length).toBe(1);
});

test("the Black one lands exactly where the White one is, also after it was moved", () => {
  const src = { width: 1000, height: 1000 }, w = { x: 200, y: 100, w: 500, h: 800 }, b = { x: 210, y: 90, w: 510, h: 816 };
  const home = standView(src, w), other = standView(src, b);
  expect(sameView(home, home, other)).toEqual(other);
  const moved = { cx: home.cx + 60, cy: home.cy - 40, zoom: home.zoom * 1.5 };
  const f = frameBox(src, 1, moved), g = frameBox(src, 1, sameView(moved, home, other));
  expect((b.y + b.h - g.y) / g.h).toBeCloseTo((w.y + w.h - f.y) / f.h, 2);
  expect(b.h / g.h).toBeCloseTo(w.h / f.h, 2);
});

test("a black piece gets a light line around it, and stays as it is inside", () => {
  const N = 30, data = new Uint8ClampedArray(N * N * 4), at = (x: number, y: number) => (y * N + x) * 4;
  for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) data.set([15, 15, 18, 255], at(x, y));
  const out = lightEdge({ width: N, height: N, data }, 3).data;
  expect([...out.slice(at(15, 15), at(15, 15) + 4)]).toEqual([15, 15, 18, 255]);
  expect([...out.slice(at(8, 15), at(8, 15) + 4)]).toEqual([201, 209, 221, 255]);
  expect(out[at(4, 15) + 3]).toBe(0);
});

test("a picture for Black goes by our own addresses only, and its name says what it is", () => {
  const at = (name: string) => artUrlForPath(`00000000-0000-4000-8000-000000000000/${name}-00000000-0000-4000-8000-000000000001.png`);
  const white = at("piece"), black = at(BLACK_ART);
  expect(isOwnArtUrl(black)).toBe(true);
  expect([isBlackArt(white), isBlackArt(black)]).toEqual([false, true]);
  const look = { from: "upload" as const, white, black };
  expect(cleanPieceArt({ look }).look).toEqual(look);
  expect(cleanPieceArt({ look: { ...look, black: "blob:https://x/1" } }).look).toBeUndefined();
});
