/**
 * How long the loading screen stays up when the game is opened. A fast opening
 * would otherwise only flash the picture. Counted from the moment the picture can
 * be seen, so a slow opening isn't made slower. To change it, change this number.
 */
export const OPENING_MS = 1500;

/** Away for less than this and it's a refresh or a way back, not a new opening. */
const SAME_VISIT_MS = 10 * 60_000;

/** Times are milliseconds since the page began to load. 0 means not yet. */
export interface Opening {
  /** The game was just opened, on its own page rather than through a link. */
  fresh: boolean;
  /** The loading screen's first frame. */
  first: number;
  /** The sharp picture is there. */
  art: number;
}

declare global {
  interface Window { __pcOpening?: Opening }
}

/** On <html> until Home is ready, for somebody who is signed in. Their Home starts without the welcome, so the page doesn't jump when it goes. */
export const KNOWN = "data-pc-known";

/** What the loading screen still has to wait once the game is ready. */
export function holdLeft(o: Opening | undefined, now: number): number {
  if (!o?.fresh || !o.first) return 0;
  // A picture that came very late was a slow opening. The soft one was up all along.
  const seen = o.art && o.art < o.first + OPENING_MS ? o.art : o.first;
  return Math.max(0, seen + OPENING_MS - now);
}

/** The most the picture may stay longer than that for what's under it to arrive. */
export const MOST_EXTRA_MS = 1000;
const first: Promise<unknown>[] = [];
/** What a page would rather have ready when the loading screen goes, such as the top of the feed. */
export function beforeOpening(work: Promise<unknown>) { first.push(work.catch(() => {})); }
/** Resolves when all of that has come, or has taken too long. */
export const firstScreen = () => Promise.race([Promise.all(first), new Promise((r) => setTimeout(r, MOST_EXTRA_MS))]);

/**
 * Runs right after the loading screen, before any other file has arrived. It
 * decides whether this is a new opening, shows the sharp pictures once they are
 * ready to draw, and notes when that was.
 *
 * Only the game's own front page counts as an opening. An invite, a shared game
 * and the way back from a sign-in or an email each come with a longer address, and
 * a refresh comes soon after the last visit. Where the browser keeps nothing, it
 * can't tell, so nothing waits.
 */
export const OPENING_SCRIPT = `(function(w,d){
var o=w.__pcOpening={fresh:false,first:0,art:0},l=w.location,h=d.documentElement,k="pc:last-here",last=Date.now();
function here(){try{w.sessionStorage.setItem(k,String(Date.now()))}catch(e){}}
try{last=Number(w.sessionStorage.getItem(k))||0}catch(e){}
o.fresh=l.pathname==="/"&&!l.search&&!l.hash&&Date.now()-last>${SAME_VISIT_MS};
if(!o.fresh)h.setAttribute("data-pc-again","");
try{for(var i=0;i<w.localStorage.length;i++)if(/^sb-.+-auth-token/.test(w.localStorage.key(i)))h.setAttribute("${KNOWN}","")}catch(e){}
here();w.addEventListener("pagehide",here);d.addEventListener("visibilitychange",function(){if(d.hidden)here()});
w.requestAnimationFrame(function(t){o.first=t});
[["pc-art","art"],["pc-title",""]].forEach(function(p){
var i=d.querySelector("#pc-loading ."+p[0]+" img");
function show(){w.requestAnimationFrame(function(t){if(p[1])o[p[1]]=t;h.setAttribute("data-"+p[0],"")})}
if(i&&i.decode)i.decode().then(show,show);else show()})
})(window,document)`;
