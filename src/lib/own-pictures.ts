import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Design } from "@/game/types";
import { uploadArt } from "@/lib/art.functions";
import { getAccountUser } from "@/lib/guest";
import { playerNote } from "@/lib/picture-verdict";
import type { PieceLook } from "@/looks/types";

/**
 * A player's own picture on a piece of their game. It stays on their device, inside
 * the design, until the game goes to someone else. Then it's uploaded and checked
 * like every other picture, and the design carries its address instead.
 */
const SIZE = 300;
const SENT = "pc:sentPictures";
const KEEP = 60;

async function toCanvas(src: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(img, 0, 0, SIZE, SIZE);
  return canvas;
}

async function asText(blob: Blob): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    // A browser that can't write WebP gives back a PNG, which works too.
    return (await toCanvas(url)).toDataURL("image/webp", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
/** The picture as text, small enough to keep on the device, and the one for Black when it has its own. */
export async function pictureLook({ blob, black }: { blob: Blob; black?: Blob }, drawn?: boolean): Promise<PieceLook> {
  return { from: "upload", white: await asText(blob), ...(black ? { black: await asText(black) } : {}), ...(drawn ? { drawn } : {}) };
}

type Own = Extract<PieceLook, { from: "upload" }>;
const isHere = (look: PieceLook): look is Own => look.from === "upload" && look.white.startsWith("data:");
const png = (picture: string) => new Promise<Blob>((done, fail) => void toCanvas(picture).then((c) => c.toBlob((b) => (b ? done(b) : fail(new Error("We couldn't read that picture."))), "image/png"), fail));

async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
/** Pictures already sent, so inviting twice doesn't upload twice: what it was, where it is now, and the one for Black. */
function sent(): [string, string, string?][] {
  try {
    const list = JSON.parse(localStorage.getItem(SENT) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Gives back the design as others may get it: own pictures uploaded, and any that
 *  can't go along taken off, with a word to the player about why. */
export function useSendPictures() {
  const upload = useServerFn(uploadArt);
  return async (design: Design): Promise<Design> => {
    const looks = Object.entries(design.art?.looks ?? {});
    const mine = looks.flatMap(([id, l]) => (isHere(l) ? [[id, l] as const] : []));
    if (!mine.length) return design;
    const next = Object.fromEntries(looks.filter(([, l]) => !isHere(l)));
    const done = (): Design => ({ ...design, art: { ...design.art, looks: next } });

    const user = await getAccountUser();
    if (!user) {
      toast.message("Your own pictures stay on this device until you have a free account. This game shows the normal look.");
      return done();
    }
    let waiting = false;
    for (const [id, look] of mine) {
      const name = `${user.id}:${await hash(look.white + (look.black ?? ""))}`;
      const before = sent().find(([k]) => k === name);
      if (before) { next[id] = { from: "upload", white: before[1], ...(before[2] ? { black: before[2] } : {}) }; continue; }
      try {
        const form = new FormData();
        form.set("kind", "look");
        form.set("own", "yes"); // ticked in the editor
        form.set("file", await png(look.white), "look.png");
        if (look.black) form.set("black", await png(look.black), "look-black.png");
        if (look.drawn) form.set("drawn", "1");
        const res = await upload({ data: form });
        next[id] = { from: "upload", white: res.url, ...(res.black ? { black: res.black } : {}) };
        waiting ||= res.status === "pending";
        if (res.status === "rejected") toast.message(playerNote("rejected", res.why, true));
        try { localStorage.setItem(SENT, JSON.stringify([[name, res.url, ...(res.black ? [res.black] : [])], ...sent()].slice(0, KEEP))); } catch { /* full, or private mode */ }
      } catch (e) {
        const piece = PIECE_LIBRARY[id]?.name ?? design.customPieces.find((p) => p.id === id)?.name ?? "piece";
        toast.error(`Your picture for the ${piece} didn't go along. ${e instanceof Error ? e.message : ""}`.trim());
      }
    }
    if (waiting) toast.message("Others see your picture once we've looked at it. Until then they see the normal look.");
    return done();
  };
}
