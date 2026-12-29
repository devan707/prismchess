import { createFileRoute } from "@tanstack/react-router";

/** The next version's test copy asks the real AI through here. See lib/ai-trial. */
export const Route = createFileRoute("/api/public/hooks/ai-trial")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { trialAsk } = await import("@/lib/ai-trial");
        const { withinLimit } = await import("@/lib/rate-limit.server");
        return trialAsk(request, { now: Date.now(), key: process.env.LOVABLE_API_KEY, within: (name, most) => withinLimit(name, most, 86_400), send: fetch });
      },
    },
  },
});
