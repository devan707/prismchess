import "../src/styles.css";
import { createRoot } from "react-dom/client";
import { createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PieceCard } from "../src/components/social/PieceCard";
import { SharedCard } from "../src/components/social/SharedCard";
import pieces from "./pieces.json";
const q = new URLSearchParams(location.search);
document.documentElement.className = q.has("light") ? "light" : "dark";
const names = q.get("n")?.split(",");
const rows = (names ? names.map((n) => pieces.find((p) => p.name === n)!) : pieces).map((p, i) => ({
  id: `${i}`, slug: `p${i}`, name: p.name, description: p.description, def: p.def, image_url: p.pic ? `/api/public/piece-img/00000000-0000-0000-0000-000000000000/${p.pic}.png` : null,
  author: { username: "maker", display_name: "A player" }, like_count: 2, comment_count: 1, play_count: 14, rating_count: 0, rating_sum: 0, comments_off: false,
})) as any[];
const staff = q.has("staff") ? <button className="h-9 w-9">⋮</button> : undefined;
const Page = () => (
  <QueryClientProvider client={new QueryClient()}>
    <main className="mx-auto max-w-6xl p-4">
      {q.has("post")
        ? rows.map((p) => <SharedCard key={p.id} card={{ post: { kind: "piece", id: p.id, slug: p.slug, name: p.name }, line: "", by: p.author, cover: null, piece: { def: p.def, image_url: p.image_url } }} />)
        : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{rows.map((p) => <PieceCard key={p.id} piece={p} staff={staff} />)}</ul>}
    </main>
  </QueryClientProvider>
);
const root = createRootRoute({ component: Outlet });
const list = createRoute({ getParentRoute: () => root, path: "/", component: Page });
const one = createRoute({ getParentRoute: () => root, path: "/pieces/$slug", component: () => <main style={{ height: 2500 }}><h1>Page of {one.useParams().slug}</h1></main> });
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: root.addChildren([list, one]), scrollRestoration: true }) as never} />);
