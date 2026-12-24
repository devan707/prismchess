import { createFileRoute } from "@tanstack/react-router";
import { BackLink } from "@/components/play/BackLink";
import { ChessScreen } from "@/components/play/ChessScreen";
import { AppShell } from "@/components/shell/AppShell";

export const Route = createFileRoute("/chess")({
  head: () => ({
    meta: [
      { title: "Play chess: Prism Chess" },
      { name: "description", content: "Play chess against the computer, a friend or someone online. Pick the level, the clock, your pieces and your board." },
      { property: "og:title", content: "Play chess on Prism Chess" },
      { property: "og:url", content: "https://www.prismchess.app/chess" },
    ],
    links: [{ rel: "canonical", href: "https://www.prismchess.app/chess" }],
  }),
  component: ChessPage,
});

function ChessPage() {
  return (
    <AppShell>
      <BackLink />
      <h1 className="mb-4 px-1 font-display text-2xl font-bold">Chess</h1>
      <ChessScreen />
    </AppShell>
  );
}
