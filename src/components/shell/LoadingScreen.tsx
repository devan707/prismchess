import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Marks <html> once the app can be used. The styles below key off it. */
const READY = "data-app-ready";

/**
 * Everything the loading screen needs, written into the page itself so it shows
 * before any other file has arrived. It hides the moment the app is ready. If
 * the app's code never arrives, it hides by itself after 12 seconds, so the
 * page underneath can still be read.
 */
export const LOADING_SCREEN_CSS = `
#pc-loading{position:fixed;inset:0;z-index:2147483646;background:#0B3D2E;overflow:hidden;opacity:1;transition:opacity .22s ease-out,visibility 0s linear .22s;animation:pc-giveup 0s linear 12s forwards}
#pc-loading picture,#pc-loading picture img{position:absolute;inset:0;width:100%;height:100%;display:block}
#pc-loading picture img{object-fit:cover;object-position:50% 72%}
#pc-loading .pc-title{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 8%);margin:0;padding:0 16px;text-align:center;color:#fff;font:700 clamp(30px,9.5vw,68px)/1.1 Cinzel,Georgia,"Times New Roman",serif;letter-spacing:.06em;text-shadow:0 2px 14px rgba(3,24,17,.75)}
#pc-loading .pc-bar{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 6%);width:min(78vw,460px);aspect-ratio:16/1;transform:translateX(-50%);background:url(/loading/bar-track.webp) center/100% 100% no-repeat}
#pc-loading .pc-fill{position:absolute;inset:0;background:url(/loading/bar-fill.webp) left center/100% 100% no-repeat;clip-path:inset(0 92% 0 0);animation:pc-fill 7s cubic-bezier(.12,.72,.24,1) forwards}
@media (min-aspect-ratio:2/3){#pc-loading .pc-title{top:calc(env(safe-area-inset-top,0px) + 5%);font-size:clamp(28px,6vh,60px)}#pc-loading picture img{object-position:50% 60%}}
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
        <source media="(min-aspect-ratio: 2/3)" srcSet="/loading/wide.webp" type="image/webp" />
        <img src="/loading/tall.webp" alt="" fetchPriority="high" decoding="async" />
      </picture>
      <p className="pc-title" aria-hidden="true">Prism Chess</p>
      <div className="pc-bar" aria-hidden="true">
        <div className="pc-fill" />
      </div>
    </div>
  );
}
