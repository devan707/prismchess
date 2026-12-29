// First, so nothing looks for a sign-in before it has moved.
import "@/lib/keep-signed-in";
// Before the address changes: whose link brought this visitor here.
import "@/lib/friend-link";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
