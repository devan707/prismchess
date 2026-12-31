import { expect, mock, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { Glob } from "bun";
import { renderToStaticMarkup } from "react-dom/server";
import { NPCS, npcBehind } from "../src/lib/npcs";

// The art list is built by Vite, which isn't here. This one has the same names in it.
const LIBRARY = Object.fromEntries([...new Glob("*/*_white.webp").scanSync("src/assets/looks")].filter((f) => !f.includes("@"))
  .map((f) => f.replace("_white.webp", "")).map((id) => [id, { id }]));
mock.module("@/looks/catalog", () => ({
  LIBRARY, MATCHABLE_PIECES: ["K", "Q"], DEFAULT_SET: "marble", findSet: () => ({}),
  drawingFor: (_: unknown, { look }: { look: { id?: string; piece?: string } }) => ({ kind: "image", src: `/stock/${look.id ?? look.piece}.webp` }),
}));
const { isKnownAvatar, readPieceAvatar } = await import("../src/looks/avatar");
const { NPC_PORTRAITS } = await import("../src/looks/npc-portraits");
const { AvatarFace } = await import("../src/components/profile/AvatarFace");

const FILES = { blacksmith: "blacksmith", jester: "purple-jester", gatekeeper: "gatekeeper" };

test("the server turns down every way to ask for an NPC's portrait", () => {
  // The same check does say yes to what players may wear.
  expect(isKnownAvatar("piece:b:animals/lion")).toBe(true);
  for (const n of NPCS) {
    const file = FILES[n.key], address = NPC_PORTRAITS[n.key];
    const tries = [address, `/assets/${file}.webp`, `/src/assets/npcs/${file}.webp`, ...[n.key, n.id, n.username, file].flatMap((x) =>
      [x, `npc:${x}`, `npcs/${x}`, `piece:npc:${x}`, `piece:w:${x}`, `piece:b:${x}`, `piece:w:npcs/${x}`, `piece:b:npcs/${x}`, `piece:b:npcs/masters/${x}`, `piece:b:../npcs/${x}`])];
    for (const t of tries) {
      expect(isKnownAvatar(t)).toBe(false);
      expect(readPieceAvatar(t)).toBeNull();
    }
  }
  const server = readFileSync("src/lib/profile.functions.ts", "utf8");
  expect(server.match(/await checkAvatar\(data\.avatar\)/g)).toHaveLength(2);
});

test("a player who copies an NPC's name and saved piece still doesn't get the portrait", () => {
  for (const n of NPCS) {
    const copy = { id: "00000000-0000-4000-8000-000000000001", username: "copycat", name: n.name, avatar: n.avatar };
    expect(npcBehind(copy)).toBeNull();
    expect(npcBehind({ ...copy, id: null })).toBeNull();
    expect(npcBehind({ name: n.name })).toBeNull();
    const html = renderToStaticMarkup(<AvatarFace avatar={copy.avatar} name={copy.name} npc={npcBehind(copy)?.key} />);
    expect(html).toContain("/stock/");
    expect(html).not.toContain(NPC_PORTRAITS[n.key]);
  }
});

test("the NPC's own account shows the portrait, whatever its profile says", () => {
  for (const n of NPCS) {
    for (const who of [{ id: n.id }, { username: n.username }, { id: null, username: null, name: n.name, npc: true }]) expect(npcBehind(who)).toBe(n);
    for (const avatar of [n.avatar, null, "anything"]) expect(renderToStaticMarkup(<AvatarFace avatar={avatar} name={n.name} npc={n.key} />)).toContain(NPC_PORTRAITS[n.key]);
  }
  expect(npcBehind(null)).toBeNull();
});

test("the app loads small files, and never the big drawings", () => {
  for (const file of Object.values(FILES)) expect(statSync(`src/assets/npcs/${file}.webp`).size).toBeLessThan(30_000);
  expect(readdirSync("src/assets/npcs/masters").sort()).toEqual(["blacksmith.png", "gatekeeper.png", "purple-jester.png"]);
  for (const f of new Glob("**/*.{ts,tsx,css}").scanSync("src")) expect(readFileSync(`src/${f}`, "utf8")).not.toMatch(/npcs\/masters\/[\w*]/);
});
