import { expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { TRAILER_ID, TRAILER_URL } from "../src/lib/about";
import { videoIn } from "../src/lib/post-media";

// It finds its pictures through Vite, which isn't here.
mock.module("@/components/home/HeroBoard", () => ({ HeroBoard: () => null }));
const { HeroClip } = await import("../src/components/home/HeroClip");

test("Home offers the trailer, and nothing comes from YouTube before the tap", () => {
  const html = renderToStaticMarkup(<HeroClip />);
  expect(html).toContain("Watch the trailer, 1 minute");
  expect(html).not.toContain("<iframe");
  expect(html.toLowerCase()).not.toMatch(/youtube|ytimg/);
});

test("the trailer on Home and the one on More are the same video", () => {
  expect(videoIn(TRAILER_URL).video?.id).toBe(TRAILER_ID);
});

test("the privacy page says where the trailer comes from", () => {
  const page = readFileSync(new URL("../src/routes/privacy.tsx", import.meta.url), "utf8").replace(/\s+/g, " ");
  expect(page).toContain("a post can hold a YouTube video, and Home can play our trailer from YouTube. Nothing goes to YouTube until you press play.");
});
