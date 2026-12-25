import { createFileRoute } from "@tanstack/react-router";
import { ChessScreen } from "@/components/play/ChessScreen";
import { AppShell } from "@/components/shell/AppShell";

export const Route = createFileRoute("/3d-chess")({
  head: () => ({
    meta: [
      { title: "Play 3D chess · Prism Chess" },
      { name: "description", content: "Play chess on a 3D board you can turn, against the computer, a friend or someone online. Watch the captures up close." },
      { property: "og:title", content: "Play 3D chess on Prism Chess" },
      { property: "og:url", content: "https://www.prismchess.app/3d-chess" },
    ],
    links: [{ rel: "canonical", href: "https://www.prismchess.app/3d-chess" }],
  }),
  component: DeepChessPage,
});

function DeepChessPage() {
  return (
    <AppShell title="3D chess" back="/lobby">
      <ChessScreen deep />
    </AppShell>
  );
}
