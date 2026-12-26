import { describe, expect, test } from "bun:test";
import { postPictures, videoIn } from "../src/lib/post-media";

const ME = "00000000-0000-4000-8000-000000000001";
const ours = (n: number) => ({ src: `/api/public/piece-img/${ME}/post-${n}.jpg`, alt: "x" });

describe("a video in a post", () => {
  const id = "dQw4w9WgXcQ";
  test("every kind of YouTube link", () => {
    for (const url of [`https://youtu.be/${id}?t=3`, `https://www.youtube.com/watch?v=${id}`, `https://m.youtube.com/watch?app=desktop&v=${id}&t=1s`, `https://youtube.com/live/${id}`]) {
      expect(videoIn(`Look\n\n${url}\n\nNice`)).toEqual({ video: { id, tall: false }, words: "Look\n\nNice" });
    }
    expect(videoIn(`https://youtube.com/shorts/${id}`)).toEqual({ video: { id, tall: true }, words: "" });
  });
  test("inside a sentence the words stay whole", () => {
    const body = `See https://youtu.be/${id} for the mate.`;
    expect(videoIn(body)).toEqual({ video: { id, tall: false }, words: body });
  });
  test("other sites and look-alikes are only text", () => {
    for (const body of ["https://boardgamegeek.com/x", `https://youtube.com.evil.example/watch?v=${id}`, `https://notyoutube.com/watch?v=${id}`, "https://youtu.be/short", `https://youtube.com/watch?v=${id}extra`]) {
      expect(videoIn(body)).toEqual({ video: null, words: body });
    }
  });
});

test("only pictures that went through our own check, four at most", () => {
  expect(postPictures([{ src: "https://evil.example/a.jpg", alt: "x" }, { src: "/updates/a.jpg", alt: "x" }, null, ours(1)])).toEqual([ours(1)]);
  expect(postPictures([1, 2, 3, 4, 5].map(ours))).toHaveLength(4);
  expect(postPictures("no")).toEqual([]);
});
