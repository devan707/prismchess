import { createFileRoute } from "@tanstack/react-router";

/**
 * Serves players' pictures (pieces, covers, profile pictures) from the private
 * bucket. Path: /api/public/piece-img/<owner id>/<file>.png|jpg
 *
 * Everything goes through the approval check in art.server.ts.
 */
export const Route = createFileRoute("/api/public/piece-img/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const path = params._splat ?? "";
        if (!/^[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.(png|jpg)$/.test(path)) {
          return new Response("Not found", { status: 404 });
        }
        const { serveArt } = await import("@/lib/art.server");
        return serveArt(path, request.headers.get("cookie"));
      },
    },
  },
});
