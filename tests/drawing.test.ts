import { afterEach, expect, test } from "bun:test";
import { drawingAsk, drawnPicture, drawOne } from "../src/lib/drawing.server";
import { clearDrawing, frameBox, STAND, standView } from "../src/lib/image-edit";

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
