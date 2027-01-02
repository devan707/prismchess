import "@/lib/translated"; // before React touches the page
import "@/lib/install"; // listens for the browser's install offer, which comes early
import { cameToReset, RESET_PATH } from "@/lib/password-reset"; // reads the address before the sign-in service clears it
import { PAGE_DESCRIPTION, PAGE_TITLE, SLOGAN_LINE } from "@/lib/slogan";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { MatchNotices } from "@/components/multiplayer/MatchNotices";
import { AppShell } from "@/components/shell/AppShell";
import { SocialHost } from "@/components/social/SocialHost";
import { AskHost } from "@/components/ui/ask";
import { HereNow } from "@/components/leaders/HereNow";
import { LevelNews } from "@/components/levels/LevelNews";
import { KeepWaitingBadge } from "@/components/badges/KeepWaitingBadge";
import { TermsGate } from "@/components/TermsGate";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Toaster } from "@/components/ui/sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { FONTS } from "../lib/fonts";
import { THEME_SCRIPT } from "../lib/theme";
import { OPENING_SCRIPT } from "../lib/opening";
import { APP_STYLES_ID, LOADING_SCREEN_CSS, LoadingPreloads, LoadingScreen } from "../components/shell/LoadingScreen";

function NotFoundComponent() {
  return (
    <AppShell prompts={false}>
      <EmptyState art="lost" title="Page not found" line="It may have moved, or the link may be missing a piece.">
        <Button asChild><Link to="/">Go home</Link></Button>
      </EmptyState>
    </AppShell>
  );
}

function isChunkLoadError(error: unknown): boolean {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const name = (error as { name?: string } | null)?.name ?? "";
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /Loading chunk \S+ failed/i.test(msg) ||
    name === "ChunkLoadError"
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    // Stale chunk after a redeploy: old HTML references a JS file that no longer exists.
    // Hard-reload once so the browser pulls the new index + chunk manifest.
    if (typeof window !== "undefined" && isChunkLoadError(error)) {
      const KEY = "prismchess.chunkReloadAt";
      const last = Number(sessionStorage.getItem(KEY) ?? "0");
      const now = Date.now();
      if (now - last > 10_000) {
        sessionStorage.setItem(KEY, String(now));
        window.location.reload();
        return;
      }
    }
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  // Without the usual frame, in case the frame is what broke.
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <EmptyState art="offline" title="This page didn't load" line="Something went wrong on our end. Try again, or go home.">
        <Button onClick={() => { router.invalidate(); reset(); }}>Try again</Button>
        <Button asChild variant="outline"><a href="/">Go home</a></Button>
      </EmptyState>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0c1113" },
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { name: "author", content: "Prism Chess" },
      { property: "og:site_name", content: "Prism Chess" },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: SLOGAN_LINE },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: SLOGAN_LINE },
      { property: "og:image", content: "https://www.prismchess.app/og-banner.jpg?v=5" },
      { name: "twitter:image", content: "https://www.prismchess.app/og-banner.jpg?v=5" },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico?v=3", type: "image/x-icon" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=4" },
      { rel: "manifest", href: "/manifest.webmanifest?v=3" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
    ],
    scripts: [
      // Added by script so a slow font server can't hold back the first screen.
      { children: `(function(d){var l=d.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(FONTS)};d.head.appendChild(l)})(document)` },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: LOADING_SCREEN_CSS }} />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: "#pc-loading{display:none}" }} />
        </noscript>
        <LoadingPreloads />
        <HeadContent />
      </head>
      <body>
        <LoadingScreen />
        <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} />
        {/* Here and not in <head>, where the browser would draw nothing at all until
            it arrived. What comes after it waits for it, so nothing shows unstyled. */}
        <link id={APP_STYLES_ID} rel="stylesheet" href={appCss} />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    let unsub: (() => void) | undefined;
    import("@/integrations/supabase/client").then(({ supabase }) => {
      const { data: sub } = supabase.auth.onAuthStateChange((event) => {
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
      unsub = () => sub.subscription.unsubscribe();
      // A reset link can open the home page instead, when the sign-in service
      // doesn't know the page it was meant for.
      if (cameToReset && window.location.pathname !== RESET_PATH) {
        void supabase.auth.getSession().then(() => router.navigate({ to: RESET_PATH, replace: true }));
      }
    });
    return () => { unsub?.(); };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <TermsGate />
      <KeepWaitingBadge />
      {/* Without this, no "Link copied", "Saved" or error message ever shows. */}
      <Toaster position="top-center" />
      <SocialHost />
      <AskHost />
      <MatchNotices />
      <LevelNews />
      <HereNow />
    </QueryClientProvider>
  );
}
