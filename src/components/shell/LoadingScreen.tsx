import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Marks <html> once the app can be used. The styles below key off it. */
const READY = "data-app-ready";

/**
 * Everything the loading screen needs, written into the page itself so it shows
 * before any other file has arrived. It hides the moment the app is ready. If
 * the app's code never arrives, it hides by itself after 12 seconds, so the
 * page underneath can still be read.
 *
 * To change the art, replace the six pictures in public/loading. The tall ones
 * are for phones and the wide ones for everything else. Then raise the number
 * below, so browsers don't mix old and new pictures.
 */
const ART = (name: string) => `/loading/${name}.webp?v=4`;

export const LOADING_SCREEN_CSS = `
html{background:#0c1113;color-scheme:dark}html.light{background:#fbf9f3;color-scheme:light}
#pc-loading{position:fixed;inset:0;z-index:2147483646;background:#050b09;overflow:hidden;opacity:1;transition:opacity .22s ease-out,visibility 0s linear .22s;animation:pc-giveup 0s linear 12s forwards}
#pc-loading picture,#pc-loading picture img{position:absolute;inset:0;width:100%;height:100%;display:block}
#pc-loading picture img{object-fit:cover;object-position:50% 50%}
#pc-loading picture.pc-title{inset:auto;left:50%;top:12%;width:min(80%,38vh);height:auto;transform:translate(-50%,-50%)}
#pc-loading picture.pc-title img{position:static;height:auto;object-fit:contain}
#pc-loading .pc-bar{position:absolute;left:50%;top:92.5%;width:70%;aspect-ratio:16/1;transform:translateX(-50%);background:url(${ART("bar-track")}) center/100% 100% no-repeat}
#pc-loading .pc-fill{position:absolute;inset:0;background:url(${ART("bar-fill")}) left center/100% 100% no-repeat;clip-path:inset(0 92% 0 0);animation:pc-fill 7s cubic-bezier(.12,.72,.24,1) forwards}
@media (min-aspect-ratio:1/1){#pc-loading picture.pc-title{top:10.5%;width:min(56%,100vh)}#pc-loading .pc-bar{top:93.8%;width:min(36%,64vh)}}
@keyframes pc-fill{to{clip-path:inset(0 7% 0 0)}}
@keyframes pc-giveup{to{opacity:0;visibility:hidden}}
html[${READY}] #pc-loading{opacity:0;visibility:hidden;pointer-events:none}
html[${READY}] #pc-loading .pc-fill{animation:none;clip-path:inset(0)}
@media (prefers-reduced-motion:reduce){#pc-loading{transition:none}#pc-loading .pc-fill{animation:none;clip-path:inset(0 40% 0 0)}}
`;

export function LoadingScreen() {
  // Ready means: the page can respond to taps, and the first screen isn't still
  // waiting on something (signed-in pages check the account first).
  const ready = useRouterState({
    select: (s) => s.status === "idle" && s.matches.every((m) => m.status !== "pending"),
  });
  useEffect(() => {
    if (ready) document.documentElement.setAttribute(READY, "");
  }, [ready]);

  return (
    <div id="pc-loading" role="status" aria-label="Loading Prism Chess">
      <picture aria-hidden="true">
        <source media="(min-aspect-ratio: 1/1)" srcSet={ART("wide")} type="image/webp" />
        <img src={ART("tall")} alt="" fetchPriority="high" decoding="async" />
      </picture>
      <picture className="pc-title" aria-hidden="true">
        <source media="(min-aspect-ratio: 1/1)" srcSet={ART("title-wide")} type="image/webp" />
        <img src={ART("title-tall")} alt="" fetchPriority="high" decoding="async" />
      </picture>
      <div className="pc-bar" aria-hidden="true">
        <div className="pc-fill" />
      </div>
    </div>
  );
}
