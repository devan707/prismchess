import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where the feed was tried out before it became Home. */
export const Route = createFileRoute("/home-feed")({
  beforeLoad: () => { throw redirect({ to: "/", replace: true }); },
});
