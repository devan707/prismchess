import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { SetupScreen } from "@/components/play/SetupScreen";
import { AppShell } from "@/components/shell/AppShell";
import { STANDARD_NAME, standardDesign } from "@/game/standard";
import { STANDARD_GAME } from "@/lib/playable";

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
  const game = useMemo(() => ({ id: STANDARD_GAME, name: STANDARD_NAME, design: standardDesign() }), []);
  return (
    <AppShell title="Chess" back="/lobby">
      <SetupScreen game={game} />
    </AppShell>
  );
}
