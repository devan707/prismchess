import { createFileRoute } from "@tanstack/react-router";

/** Stripe tells us here that a gift was paid, went back, or stopped. See lib/gifts.server. */
export const Route = createFileRoute("/api/public/hooks/stripe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { stripeNotice } = await import("@/lib/gifts.server");
        return stripeNotice(request);
      },
    },
  },
});
