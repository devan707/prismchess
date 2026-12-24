import { createFileRoute } from "@tanstack/react-router";

/** The unsubscribe button built into mail apps posts here (RFC 8058). Opening
 *  the address only leads to the page with the button, because mail scanners
 *  open links by themselves. */
export const Route = createFileRoute("/api/public/unsubscribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        const { applyEmailLink } = await import("@/lib/email.server");
        const action = token.startsWith("stop-") ? await applyEmailLink(token) : null;
        return Response.json({ ok: !!action }, { status: action ? 200 : 400 });
      },
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        return new Response(null, {
          status: 302,
          headers: { Location: `/email?stop=${encodeURIComponent(token)}` },
        });
      },
    },
  },
});
