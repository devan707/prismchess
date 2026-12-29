import "../src/styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { Drawing } from "../src/components/pieces/maker/Drawing";
import { CoverEditor } from "../src/components/art/CoverEditor";
import { withDrawn } from "../src/lib/drawn-pictures";
import { useChest } from "../src/components/pieces/maker/Chest";
import { loadDrawn } from "../src/lib/drawn-pictures";
import { Toaster } from "sonner";
function Piece() {
  const { chest, setChest } = useChest();
  const [made, setMade] = useState<string[]>([]), [busy, setBusy] = useState(false), [art, setArt] = useState<string[]>([]);
  useEffect(() => { void loadDrawn("test").then(setMade); }, []);
  return <><Drawing words="" about={{ name: "Dragon" }} made={made} onMade={(m) => setMade((w) => withDrawn(m, w))} piece={location.search.includes("fresh") ? "fresh" : "test"} busy={busy} onBusy={setBusy} chest={chest} onChest={setChest} onAccount={() => {}}
    onDone={(a) => setArt([a.blob, a.black].filter(Boolean).map((b) => URL.createObjectURL(b as Blob)))} />
    <div id="result" className="flex">{art.map((u, i) => <span key={u} style={{ background: i ? "#4a7a5a" : "#e8dcc0", width: 150 }}><img src={u} /></span>)}</div></>;
}
if (location.search.includes("light")) document.documentElement.classList.remove("dark");
const cover = location.search.includes("cover");
const root = createRootRoute({ component: () => <div className="p-4">{cover ? <CoverEditor gameId="00000000-0000-4000-8000-000000000001" gameName="Castle Siege" /> : <Piece />}<Toaster /></div> });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory() }) as never} /></QueryClientProvider>);
