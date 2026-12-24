import { createFileRoute } from "@tanstack/react-router";
import type { Design, PieceDef } from "@/game/types";
import type { ShareCard } from "@/lib/share-image.server";

/**
 * The picture shown when someone shares a link:
 *   /api/public/share-img/v/<built-in id>.png   a built-in variant
 *   /api/public/share-img/g/<slug>.png          a published game
 *   /api/public/share-img/p/<slug>.png          a piece
 *   /api/public/share-img/m/<token>.png         an invite
 */
async function cardFor(kind: string, id: string): Promise<ShareCard | null> {
  if (kind === "v") {
    const { BUILTIN_GAMES } = await import("@/game/library");
    const g = BUILTIN_GAMES.find((x) => x.id === id);
    return g ? { name: g.name, below: ["Play it free in your browser."], design: g.build() } : null;
  }
  const { publicProfiles } = await import("@/lib/public-profiles.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const nameOf = async (userId: string) => {
    const p = (await publicProfiles([userId])).get(userId);
    return p ? p.display_name ?? p.username : null;
  };
  if (kind === "g") {
    const { data: g } = await supabaseAdmin
      .from("published_games").select("name, design, author_id, is_hidden").eq("slug", id).maybeSingle();
    if (!g || g.is_hidden) return null;
    const by = await nameOf(g.author_id);
    return { name: g.name, below: [...(by ? [`A game by ${by}`] : []), "Play it free in your browser."], design: g.design as unknown as Design };
  }
  if (kind === "p") {
    const { data: p } = await supabaseAdmin
      .from("custom_pieces").select("name, def, image_url, author_id, is_hidden, visibility").eq("slug", id).maybeSingle();
    if (!p || p.is_hidden || p.visibility !== "public") return null;
    const by = await nameOf(p.author_id);
    const def = p.def as unknown as PieceDef;
    return {
      name: p.name,
      below: [by ? `A chess piece by ${by}` : "A chess piece", "Put it in your own game, free."],
      piece: { ...def, imageUrl: p.image_url ?? def.imageUrl },
    };
  }
  if (kind === "m") {
    const { data: m } = await supabaseAdmin
      .from("matches").select("host_id, design, design_name").eq("share_token", id).maybeSingle();
    if (!m) return null;
    return {
      lead: `${(await nameOf(m.host_id)) ?? "A friend"} challenged you to`,
      name: m.design_name,
      below: ["No account needed. Tap to play."],
      design: m.design as unknown as Design,
    };
  }
  return null;
}

export const Route = createFileRoute("/api/public/share-img/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const m = /^([vgpm])\/([A-Za-z0-9_-]{1,120})\.png$/.exec(params._splat ?? "");
        const plain = () => new Response(null, { status: 302, headers: { Location: "/og-banner.jpg?v=3", "Cache-Control": "public, max-age=300" } });
        if (!m) return plain();
        try {
          const card = await cardFor(m[1], m[2]);
          if (!card) return plain();
          const [{ drawShareCard }, { approvedArt }, { wardrobe }] = await Promise.all([
            import("@/lib/share-image.server"), import("@/lib/art.server"), import("@/lib/share-looks.server"),
          ]);
          const png = await drawShareCard(card, { loadArt: approvedArt, looks: wardrobe });
          return new Response(png as BodyInit, {
            headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
          });
        } catch (e) {
          console.error("[share-img]", e);
          return plain();
        }
      },
    },
  },
});
