import { expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { signatureTrack } from "../src/audio/signature";
import { BUILTIN_GAMES } from "../src/game/library";

const FILES = "src/assets/music/signature";

test("each of our own games plays its own track, and classic chess keeps the shared ones", () => {
  const played = BUILTIN_GAMES.map((g) => [g.name, signatureTrack(g.name, g.build())]);
  expect(Object.fromEntries(played)).toEqual({
    "Classic Chess": null,
    "Mini Chess": "mini-chess",
    "Battle of the Knights": "battle-of-the-knights",
    Menagerie: "menagerie",
    "Grand Menagerie": "grand-menagerie",
    "House of Mirrors": "house-of-mirrors",
    "Pawns & King": "pawns-and-king",
  });
  // These two are shared games of ours, not in the library.
  expect(signatureTrack("Castle Siege", { rows: 10, cols: 10 })).toBe("castle-siege");
  expect(signatureTrack("The Knight Before Christmas", { rows: 8, cols: 8 })).toBe("the-knight-before-christmas");
});

test("a player's own game keeps the shared tracks", () => {
  expect(signatureTrack("Alien Invasion", { rows: 8, cols: 8 })).toBeNull();
  expect(signatureTrack("Menagerie of mine", { rows: 8, cols: 8 })).toBeNull();
  expect(signatureTrack("Castle Siege", { rows: 8, cols: 8 })).toBeNull();
  expect(signatureTrack("constructor", { rows: 8, cols: 8 })).toBeNull();
});

test("every track has its file, and no file is left over", () => {
  const tracks = [
    ...BUILTIN_GAMES.map((g) => signatureTrack(g.name, g.build())).filter(Boolean),
    "castle-siege",
    "the-knight-before-christmas",
  ];
  expect(existsSync(FILES)).toBe(true);
  expect(readdirSync(FILES).sort()).toEqual(tracks.map((t) => `${t}.mp3`).sort());
});
