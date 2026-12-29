import "../src/styles.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { Route as Make } from "../src/routes/make";
import { useSendPictures } from "../src/lib/own-pictures";
import { loadDraft } from "../src/lib/make-draft";
if (location.search.includes("light")) document.documentElement.classList.remove("dark");
/** What another player gets of the game. */
function Send() {
  const send = useSendPictures();
  (window as any).sendIt = async () => JSON.stringify((await send(loadDraft("classic-8")!.design)).art);
  return null;
}
const root = createRootRoute({ component: () => <><Outlet /><Send /><Toaster /></> });
const make = (Make as any).update({ id: "/make", path: "/make", getParentRoute: () => root });
const other = createRoute({ getParentRoute: () => root, path: "$", component: () => <p id="elsewhere">Another page</p> });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={createRouter({ routeTree: root.addChildren([make, other]), history: createMemoryHistory({ initialEntries: ["/make"] }) }) as never} /></QueryClientProvider>);
