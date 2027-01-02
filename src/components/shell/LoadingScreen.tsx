import { useEffect } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import barFill from "@/assets/loading/bar-fill.webp";
import barTrack from "@/assets/loading/bar-track.webp";
import tall from "@/assets/loading/tall.webp";
import titleTall from "@/assets/loading/title-tall.webp";
import titleWide from "@/assets/loading/title-wide.webp";
import wide from "@/assets/loading/wide.webp";
import { firstScreen, holdLeft, KNOWN } from "@/lib/opening";
import { TALL_PREVIEW, WIDE_PREVIEW } from "./loading-preview";
import { LOADING_TAGLINE, LOADING_TAGLINE_HEIGHT } from "./loading-tagline";

/** Marks <html> once the app can be used. The styles below key off it. */
const READY = "data-app-ready";
/** The app's own stylesheet, which comes after the loading screen in the page. */
export const APP_STYLES_ID = "pc-styles";

const WIDE = "(min-aspect-ratio: 1/1)";
const TALL = `not all and ${WIDE}`;
const WIDEST = Math.max(...LOADING_TAGLINE.map((part) => part.width));

/**
 * Everything the loading screen needs, written into the page itself so it shows
 * before any other file has arrived. It starts in the color of Android's icon
 * screen, which comes just before it, and the picture fades in from there. It
 * hides once the app is ready and the picture has had its moment (see
 * src/lib/opening.ts). On a refresh or through a link nothing is held, so the
 * picture only comes if that takes a while. While it's held, Home gets the top of the feed
 * with its pictures, and afterwards the other tabs come in quietly. If the app's code never arrives, it hides by itself after
 * 12 seconds, so the page underneath can still be read.
 *
 * To change the art, replace the six pictures in src/assets/loading and make the
 * two small ones in loading-preview.ts again. The tall ones are for phones and the
 * wide ones for everything else. Each file's address changes with its content, so
 * phones keep them and never mix old and new.
 */
export const LOADING_SCREEN_CSS = `
html[${KNOWN}] #pc-welcome{display:none}#pc-place{display:none}html[${KNOWN}] #pc-place{display:block}
html{background:#0c1113;color-scheme:dark}html.light{background:#fbf9f3;color-scheme:light}
#pc-loading{position:fixed;inset:0;z-index:2147483646;background:#0c1113;overflow:hidden;opacity:1;transition:opacity .22s ease-out,visibility 0s linear .22s;animation:pc-giveup 0s linear 12s forwards}
#pc-loading picture,#pc-loading picture img{position:absolute;inset:0;width:100%;height:100%;display:block}
#pc-loading picture img{object-fit:cover;object-position:50% 50%}
#pc-loading .pc-title{position:absolute;left:50%;top:12%;width:min(80%,38vh);transform:translate(-50%,-50%)}
#pc-loading .pc-title :is(picture,img){position:static;height:auto;object-fit:contain}
#pc-loading .pc-line{position:absolute;top:106%;right:.6%;width:66%;display:flex;flex-direction:column;align-items:flex-end;fill:#e2e8f0;filter:drop-shadow(0 1px 3px #000)}
#pc-loading .pc-line svg{display:block;min-width:0;height:auto}
#pc-loading .pc-soft img{filter:blur(14px);transform:scale(1.1)}
#pc-loading .pc-soft,#pc-loading .pc-bar{animation:pc-in .3s ease-out both}
#pc-loading .pc-art,#pc-loading .pc-title{opacity:0;transition:opacity .3s ease-out}
html[data-pc-again] #pc-loading :is(.pc-soft,.pc-bar){animation-delay:.4s}
html[data-pc-again] #pc-loading :is(.pc-art,.pc-title){transition-delay:.4s}
html[data-pc-art] #pc-loading .pc-art,html[data-pc-title] #pc-loading .pc-title{opacity:1}
#pc-loading .pc-bar{position:absolute;left:50%;top:92.5%;width:70%;aspect-ratio:16/1;transform:translateX(-50%);background:url(${barTrack}) center/100% 100% no-repeat}
#pc-loading .pc-fill{position:absolute;inset:0;background:url(${barFill}) left center/100% 100% no-repeat;clip-path:inset(0 92% 0 0);animation:pc-fill 7s cubic-bezier(.12,.72,.24,1) forwards}
@media (min-aspect-ratio:1/1){#pc-loading .pc-title{top:10.5%;width:min(56%,100vh)}#pc-loading .pc-line{top:112%;width:44%}#pc-loading .pc-bar{top:93.8%;width:min(36%,64vh)}}
@keyframes pc-in{from{opacity:0}}
@keyframes pc-fill{to{clip-path:inset(0 7% 0 0)}}
@keyframes pc-giveup{to{opacity:0;visibility:hidden}}
html[${READY}] #pc-loading{opacity:0;visibility:hidden;pointer-events:none}
@media (prefers-reduced-motion:reduce){#pc-loading{transition:none}#pc-loading :is(.pc-art,.pc-title){transition-duration:0s}#pc-loading :is(.pc-soft,.pc-bar){animation-duration:0s}#pc-loading .pc-fill{animation:none;clip-path:inset(0 40% 0 0)}}
`;

/** Resolves once the app's styles are in, or can't be had. */
function styled(): Promise<void> {
  const link = document.getElementById(APP_STYLES_ID) as HTMLLinkElement | null;
  if (!link || link.sheet) return Promise.resolve();
  return new Promise((done) => {
    link.addEventListener("load", () => done(), { once: true });
    link.addEventListener("error", () => done(), { once: true });
  });
}

/** Runs the bar from wherever it is to its end. */
function finishBar(ms: number) {
  const fill = document.querySelector<HTMLElement>("#pc-loading .pc-fill");
  if (!fill?.animate) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  fill.animate([{ clipPath: getComputedStyle(fill).clipPath }, { clipPath: "inset(0 0% 0 0)" }], {
    duration: still ? 0 : ms, easing: "ease-in-out", fill: "forwards",
  });
}

/** How long the bar takes to its end. */
const BAR_MS = 250;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The pages behind the tabs. */
const TABS = ["/lobby", "/create", "/forum", "/more"] as const;
/** Gets their code once there's nothing better to do, so the first tap on each is quick. */
function fetchTabs(router: ReturnType<typeof useRouter>) {
  const slow = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (slow) return;
  const calm = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
  const next = (i: number) => calm(() => {
    const route = TABS[i] && router.routesByPath[TABS[i]];
    if (route) void Promise.resolve(router.loadRouteChunk(route)).catch(() => {}).then(() => next(i + 1));
  });
  next(0);
}

/** Goes first in <head>, so the picture is asked for before the app's code. */
export function LoadingPreloads() {
  return (
    <>
      <link rel="preload" as="image" type="image/webp" href={tall} media={TALL} fetchPriority="high" />
      <link rel="preload" as="image" type="image/webp" href={wide} media={WIDE} fetchPriority="high" />
    </>
  );
}

export function LoadingScreen() {
  const router = useRouter();
  // Ready means: the page can respond to taps, and the first screen isn't still
  // waiting on something (signed-in pages check the account first).
  const ready = useRouterState({
    select: (s) => s.status === "idle" && s.matches.every((m) => m.status !== "pending"),
  });
  useEffect(() => {
    const page = document.documentElement;
    if (!ready || page.hasAttribute(READY)) return;
    let gone = false;
    void (async () => {
      await styled();
      const left = holdLeft(window.__pcOpening, performance.now());
      if (left) {
        await wait(left - BAR_MS);
        await firstScreen();
      }
      if (gone) return;
      finishBar(BAR_MS);
      if (left) await wait(BAR_MS);
      if (gone) return;
      page.setAttribute(READY, "");
      fetchTabs(router);
    })();
    return () => { gone = true; };
  }, [ready, router]);

  return (
    <div id="pc-loading" role="status" aria-label="Loading Prism Chess">
      <picture className="pc-soft" aria-hidden="true">
        <source media={WIDE} srcSet={WIDE_PREVIEW} type="image/webp" />
        <img src={TALL_PREVIEW} alt="" />
      </picture>
      <picture className="pc-art" aria-hidden="true">
        <source media={WIDE} srcSet={wide} type="image/webp" />
        <img src={tall} alt="" fetchPriority="high" decoding="async" />
      </picture>
      <div className="pc-title" aria-hidden="true">
        <picture>
          <source media={WIDE} srcSet={titleWide} type="image/webp" />
          <img src={titleTall} alt="" fetchPriority="high" decoding="async" />
        </picture>
        {/* On the right, clear of the crystal, which reaches the title on some screens. */}
        <div className="pc-line">
          {LOADING_TAGLINE.map((part) => (
            <svg key={part.text} viewBox={`0 -8 ${part.width} ${LOADING_TAGLINE_HEIGHT}`} style={{ width: `${(100 * part.width) / WIDEST}%` }}>
              <path d={part.d} />
            </svg>
          ))}
        </div>
      </div>
      <div className="pc-bar" aria-hidden="true">
        <div className="pc-fill" />
      </div>
    </div>
  );
}
