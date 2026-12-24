import { createFileRoute } from "@tanstack/react-router";
import { ChessScreen } from "@/components/play/ChessScreen";
import { AppShell } from "@/components/shell/AppShell";

export const Route = createFileRoute("/chess")({
  head: () => ({
    meta: [
      { title: "Play chess · Prism Chess" },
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
    <AppShell title="Chess" back="/lobby">
      <ChessScreen />
    </AppShell>
  );
}
