import { createFileRoute } from "@tanstack/react-router";

/** The still of a YouTube video in a post, fetched by us, so YouTube hears nothing about a
 *  reader until they press play. Path: /api/public/video-img/<the video's 11 letters> */
export const Route = createFileRoute("/api/public/video-img/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=600" } });
        if (!/^[\w-]{11}$/.test(params.id)) return missing();
        try {
          const still = await fetch(`https://i.ytimg.com/vi/${params.id}/hqdefault.jpg`, { signal: AbortSignal.timeout(5000), redirect: "error" });
          if (!still.ok || !still.headers.get("content-type")?.startsWith("image/jpeg")) return missing();
          return new Response(await still.arrayBuffer(), {
            headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
          });
        } catch {
          return missing();
        }
      },
    },
  },
});
