import { createFileRoute, redirect } from "@tanstack/react-router";

// Players used to suggest topics here. Now they start them, so old links go there.
export const Route = createFileRoute("/_authenticated/forum/suggest")({
  beforeLoad: () => { throw redirect({ to: "/forum/new", replace: true }); },
});
