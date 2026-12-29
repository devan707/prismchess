import "../src/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { PieceBuilderForm } from "../src/components/pieces/PieceBuilderForm";
import { line } from "../src/game/sentences";
import { rememberThen, savePieceDraft } from "../src/lib/piece-draft";
const q = new URLSearchParams(location.search), bob = q.has("bob");
document.documentElement.className = q.has("light") ? "light" : "dark";
if (!sessionStorage.getItem("on")) {
  savePieceDraft("new", { name: bob ? "Bob" : "Catapult", description: "", wish: bob ? "moves two squares and freezes pieces" : "a catapult that throws my pawns", wizard: true, emoji: "", iconMode: "library", structure: false, needs: [], overrideEnabled: false, overridePts: 3, abilityRequest: "", lines: [line("own", { far: "2" })] } as never);
  rememberThen("look", "new");
  sessionStorage.setItem("on", "1");
}
const root = createRootRoute({ component: () => <QueryClientProvider client={new QueryClient()}><main className="p-4"><PieceBuilderForm way="wizard" onWay={() => {}} /></main><Toaster /></QueryClientProvider> });
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory() }) as never} />);
