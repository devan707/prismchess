import { createFileRoute } from "@tanstack/react-router";
import { BUILTIN_GAMES } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { SITE_ORIGIN } from "@/lib/share";
import { sitemap } from "@/lib/sitemap";
import { QUESTS } from "@/quests/quests";
import { closedBy, REALMS } from "@/quests/realms";

const PAGES = ["/", "/chess", "/lobby", "/create", "/pieces/new", "/make", "/discover", "/pieces", "/variants", "/forum", "/leaderboard", "/help", "/about", "/house-rules", "/privacy", "/terms"];

/** Every page a visitor can open, for search engines: ours, and what players shared with everyone. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const [games, pieces, topics] = await Promise.all([
          db.from("published_games").select("slug, updated_at").eq("is_hidden", false).order("created_at", { ascending: false }).limit(5000),
          db.from("custom_pieces").select("slug, updated_at").eq("visibility", "public").eq("is_hidden", false).order("created_at", { ascending: false }).limit(5000),
          db.from("forum_topics").select("id, updated_at").eq("is_hidden", false).order("created_at", { ascending: false }).limit(5000),
        ]);
        const entries = [
          ...PAGES.map((path) => ({ path })),
          ...BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => ({ path: `/v/${g.id}` })),
          ...REALMS.map((r) => ({ path: `/realms/${r.id}` })),
          // Later chapters require progress; send new visitors to a playable starting point.
          ...QUESTS.filter((q) => !closedBy(q.id, [])).map((q) => ({ path: `/quests/${q.id}` })),
          // One list that fails leaves the others standing.
          ...(games.data ?? []).map((g) => ({ path: `/g/${g.slug}`, changed: g.updated_at })),
          ...(pieces.data ?? []).map((p) => ({ path: `/pieces/${p.slug}`, changed: p.updated_at })),
          ...(topics.data ?? []).map((t) => ({ path: `/forum/${t.id}`, changed: t.updated_at })),
        ];
        return new Response(sitemap(SITE_ORIGIN, entries), { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
      },
    },
  },
});
