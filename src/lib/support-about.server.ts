// Server-only. The game and piece that go with a support message. Kept as a file next to the pictures,
// where only the server can open it: a game may never have been saved anywhere but on their own device.
import type { Design, PieceDef } from "@/game/types";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { ART_BUCKET } from "@/lib/art.server";
import { cleanDesignArt } from "@/lib/art-url";
import type { SupportAbout, SupportTags } from "@/lib/support-about";

const FOLDER = "support";
const fileOf = (id: string) => `${FOLDER}/${id}.json`;
const files = () => db.storage.from(ART_BUCKET);

const looksLikeAGame = (d: Record<string, unknown>) =>
  [d.rows, d.cols].every((n) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 40) && Array.isArray(d.placements) && (d.customPieces === undefined || Array.isArray(d.customPieces));

/** Looks up what they picked. What isn't there, or isn't theirs to show, is left out. */
export async function findAbout(tags: SupportTags, userId: string | null): Promise<SupportAbout | null> {
  const about: SupportAbout = {};
  const { game, piece } = tags;
  if (game) {
    const [kind, id] = [game.id.slice(0, game.id.indexOf(":")), game.id.slice(game.id.indexOf(":") + 1)];
    if (kind === "builtin") {
      const { BUILTIN_GAMES } = await import("@/game/library");
      const ours = BUILTIN_GAMES.find((g) => g.id === id);
      if (ours) about.game = { name: ours.name, link: `/v/${ours.id}`, design: null };
    } else if (kind === "published") {
      const { data } = await db.from("published_games").select("name, slug, design").or(/^[0-9a-f-]{36}$/.test(id) ? `id.eq.${id}` : `slug.eq.${id.replace(/[^\w-]/g, "")}`).maybeSingle();
      if (data) about.game = { name: data.name, link: `/g/${data.slug}`, design: data.design as unknown as Design };
    } else {
      // Too big or not a game after all: the name still helps.
      const design = game.design && looksLikeAGame(game.design) ? cleanDesignArt(game.design as unknown as Design) : null;
      about.game = { name: game.name || "A game without a name", link: null, design };
    }
  }
  if (piece) {
    const { data: p } = await db.from("custom_pieces").select("name, slug, def, image_url, visibility, is_hidden, author_id").eq("id", piece).maybeSingle();
    const open = p?.visibility === "public" && !p.is_hidden;
    if (p && (open || (!!userId && p.author_id === userId))) {
      about.piece = { name: p.name, link: open ? `/pieces/${p.slug}` : null, def: { ...(p.def as unknown as PieceDef), ...(p.image_url ? { imageUrl: p.image_url } : {}) } };
    }
  }
  return about.game || about.piece ? about : null;
}

export async function keepAbout(id: string, about: SupportAbout): Promise<void> {
  const { error } = await files().upload(fileOf(id), JSON.stringify(about), { contentType: "application/json", upsert: true });
  if (error) throw new Error(error.message);
}

export async function readAbout(id: string): Promise<SupportAbout | null> {
  const { data } = await files().download(fileOf(id));
  try { return data ? (JSON.parse(await data.text()) as SupportAbout) : null; } catch { return null; }
}

/** Which messages have something with them. */
export async function withAbout(): Promise<Set<string>> {
  const { data } = await files().list(FOLDER, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  return new Set((data ?? []).map((f) => f.name.replace(/\.json$/, "")));
}

export async function dropAbout(ids: string[]): Promise<void> {
  if (ids.length) await files().remove(ids.map(fileOf));
}

/** In words, for the Blacksmith. */
export async function aboutInWords(id: string): Promise<string | undefined> {
  const about = await readAbout(id);
  if (!about) return undefined;
  const [{ gameInWords, pieceInWords }, { linesOf }] = await Promise.all([import("@/game/wish-check"), import("@/game/sentences")]);
  const said = (make: () => string) => { try { return make().slice(0, 3000); } catch { return "It can't be put in words."; } };
  const { game, piece } = about;
  return [
    ...(game ? [`They say it's about the game ${JSON.stringify(game.name)}.${game.design ? ` ${said(() => gameInWords(game.design!))}` : game.link ? " It's one of the game's own." : " Its rules didn't come along."}`] : []),
    ...(piece ? [`They say it's about the piece ${JSON.stringify(piece.name)}. What it does: ${said(() => pieceInWords(linesOf(piece.def)))}`] : []),
  ].join("\n");
}
