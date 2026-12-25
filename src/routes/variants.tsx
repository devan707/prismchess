import { createFileRoute, redirect } from "@tanstack/react-router";

// The Play screen has every game now. Older links and saved pages still land on it.
export const Route = createFileRoute("/variants")({
  beforeLoad: () => { throw redirect({ to: "/lobby", hash: "signature" }); },
});
