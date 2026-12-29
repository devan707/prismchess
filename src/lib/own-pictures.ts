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

/** The picture as text, small enough to keep on the device. */
export async function pictureLook(blob: Blob): Promise<PieceLook> {
  const url = URL.createObjectURL(blob);
  try {
    // A browser that can't write WebP gives back a PNG, which works too.
    return { from: "upload", white: (await toCanvas(url)).toDataURL("image/webp", 0.85) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const isHere = (look: PieceLook) => look.from === "upload" && look.white.startsWith("data:");

async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
/** Pictures already sent, so inviting twice doesn't upload twice. */
function sent(): [string, string][] {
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
    const mine = looks.filter(([, l]) => isHere(l));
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
      const white = (look as { white: string }).white;
      const name = `${user.id}:${await hash(white)}`;
      const before = sent().find(([k]) => k === name)?.[1];
      if (before) { next[id] = { from: "upload", white: before }; continue; }
      try {
        const blob = await new Promise<Blob | null>((done, fail) => void toCanvas(white).then((c) => c.toBlob(done, "image/png"), fail));
        if (!blob) throw new Error("We couldn't read that picture.");
        const form = new FormData();
        form.set("kind", "look");
        form.set("own", "yes"); // ticked in the editor
        form.set("file", blob, "look.png");
        const res = await upload({ data: form });
        next[id] = { from: "upload", white: res.url };
        waiting ||= res.status === "pending";
        if (res.status === "rejected") toast.message(playerNote("rejected", res.why));
        try { localStorage.setItem(SENT, JSON.stringify([[name, res.url], ...sent()].slice(0, KEEP))); } catch { /* full, or private mode */ }
      } catch (e) {
        const piece = PIECE_LIBRARY[id]?.name ?? design.customPieces.find((p) => p.id === id)?.name ?? "piece";
        toast.error(`Your picture for the ${piece} didn't go along. ${e instanceof Error ? e.message : ""}`.trim());
      }
    }
    if (waiting) toast.message("Others see your picture once we've looked at it. Until then they see the normal look.");
    return done();
  };
}
