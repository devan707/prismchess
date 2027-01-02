import { memo, startTransition, useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { LiveBoard } from "@/components/community/LiveBoard";
import { GameCover } from "@/components/GameCover";
import { Images, Play, Sparkles } from "@/components/icons";
import { ChallengeButton, useMyId } from "@/components/multiplayer/ChallengeButton";
import { MakerLink } from "@/components/social/MakerLink";
import { SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import type { Design, GameState } from "@/game/types";
import type { FeedGameCard } from "@/lib/home-feed";
import { canAsk } from "@/lib/maker-challenge";
import { findPlayable, startOf } from "@/lib/playable";
import { pageOf } from "@/lib/post";
import { cn } from "@/lib/utils";
import type { OpenCard } from "./useCentered";

/** As long as the fade below, so the board is still there while its cover comes back. */
const FADE = 600;
/** A board is set up under its cover once it's this close to the screen, so the fade only has to fade. */
const CLOSE = "60% 0px";
/** A picture that takes longer than this comes in during the fade. */
const PICTURES_MS = 1200;

/** Resolves once every picture on the board can be drawn, and the board has been laid out. */
async function drawable(board: Element) {
  await Promise.race([
    Promise.all([...board.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))),
    new Promise((r) => setTimeout(r, PICTURES_MS)),
  ]);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** Games somebody started here, for as long as the app stays open. */
const games = new Map<string, GameState>();

/** A game in the feed: its cover, and under it the board, both in one place that keeps its height.
 *  The cover fades while it's the open one. */
export const TryCard = memo(function TryCard({ game: g, at, which, put, onTry, onClose }: {
  game: FeedGameCard;
  /** Its place in the feed. The same game can come again further down. */
  at: string;
  which: OpenCard;
  put: (id: string, el: Element | null) => void;
  onTry: (id: string) => void;
  onClose: (id: string) => void;
}) {
  const open = useSyncExternalStore(which.watch, () => which.is(at), () => false);
  const [design, setDesign] = useState<Design | null>(null);
  const [failed, setFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [there, setThere] = useState(false);
  /** The board is drawn, pieces and all. */
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(() => games.has(g.id));
  /** They touched the board, so they know it is a real one. */
  const [touched, setTouched] = useState(false);
  const stage = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null);

  useEffect(() => { put(at, stage.current); return () => put(at, null); }, [at, put]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const eye = new IntersectionObserver(([e]) => setNear(!!e?.isIntersecting), { rootMargin: CLOSE });
    eye.observe(el);
    return () => eye.disconnect();
  }, []);
  const wanted = open || near;
  useEffect(() => {
    if (!wanted || design) return;
    let alive = true;
    setFailed(false);
    findPlayable(g.id).then((x) => { if (!alive) return; if (x) setDesign(x.design); else setFailed(true); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
    // A tap asks again when it didn't work the first time.
  }, [wanted, open, design, g.id]);
  useEffect(() => {
    // Bit by bit, so it doesn't get in the way of scrolling.
    if (wanted) { startTransition(() => setThere(true)); return; }
    const t = setTimeout(() => { setThere(false); setReady(false); }, FADE);
    return () => clearTimeout(t);
  }, [wanted]);
  const set = there && !!design;
  useEffect(() => {
    if (!set || !under.current) return;
    let alive = true;
    void drawable(under.current).then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [set]);
  const keep = useCallback((s: GameState | null) => { if (s) games.set(g.id, s); else games.delete(g.id); setStarted(!!s); }, [g.id]);

  const me = useMyId();
  const maker = g.author && g.post.kind === "game" && canAsk(g.author.id) && g.author.id !== me ? g.author : null;
  const shown = open && set && ready;
  const spares = !!design && Object.values(design.reserves?.w ?? {}).some((n) => n > 0);
  // No taller than most of the screen, so a whole board fits between the bars.
  const size = (less = "0px"): CSSProperties => ({ width: `calc(min(100%, 58svh * ${g.cols / g.rows}) - ${less})`, marginInline: "auto" });
  const page = { to: pageOf(g.post) } as { to: "/" };
  return (
    <article data-open={shown || undefined} aria-label={g.post.name} className="prism-panel rounded-xl border">
      <div className="flex items-start justify-between gap-2 px-3 pt-3">
        <div className="min-w-0">
          <h3 className="title-card truncate text-base"><Link {...page} className="hover:underline">{g.post.name}</Link></h3>
          {g.author ? <MakerLink maker={g.author} className="-my-1" /> : <p className="text-xs text-muted-foreground">By Prism Chess</p>}
        </div>
        <p className="flex shrink-0 flex-wrap justify-end gap-1 pt-0.5">
          {g.tags.map((t) => <span key={t} className="rounded border border-foreground/15 px-1.5 py-0.5 text-[11px] font-medium text-foreground/80">{t}</span>)}
        </p>
      </div>
      <div ref={stage} className="mt-2 grid px-3 *:col-start-1 *:row-start-1">
        {/* Holds the board's room, whether it's there or not. */}
        <div aria-hidden style={{ ...size(), aspectRatio: `${g.cols} / ${g.rows}`, marginBottom: "3.25rem" }} />
        <div ref={under} inert={!shown} className="min-w-0">
          {set && design && (
            <div className="relative" onPointerDownCapture={() => setTouched(true)} style={size(spares ? `${4 * g.cols / g.rows}rem` : undefined)}>
              <LiveBoard design={design} countsAs={null} keep={{ state: games.get(g.id) ?? null, put: keep }} />
              {/* The line under the board says it too, so this is only for the eye. Taps go through it. */}
              <div aria-hidden style={{ aspectRatio: `${g.cols} / ${g.rows}` }} className={cn("pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center transition-opacity duration-500 motion-reduce:transition-none", (!shown || started || touched) && "opacity-0")}>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground/90 backdrop-blur-sm"><Sparkles className="h-3.5 w-3.5" /> Try a move right here</span>
              </div>
            </div>
          )}
        </div>
        <div inert={shown} className={cn("z-10 -mx-3 flex flex-col bg-card transition-opacity duration-600 ease-in-out motion-reduce:transition-none", near && "will-change-[opacity]", shown && "pointer-events-none opacity-0")}>
          <button type="button" tabIndex={-1} aria-hidden onClick={() => onTry(at)} className="block w-full cursor-pointer">
            <GameCover as="span" id={g.author ? `pub:${g.post.id}` : g.post.id} name={g.post.name} src={g.cover} bare className="aspect-[1200/630]" />
          </button>
          <div className="flex flex-1 flex-col justify-center gap-3 px-3 py-3">
            {g.description && <p className="line-clamp-3 break-words text-sm text-foreground/85">{g.description}</p>}
            <div className="flex items-center gap-3">
              <Button variant="secondary" aria-label={`Try ${g.post.name} here`} onClick={() => onTry(at)}><Play /> {started ? "Go on" : "Try it"}</Button>
              <p role="status" className="text-xs text-muted-foreground">
                {failed && open ? "Couldn't load this board." : open && !shown ? "Setting up the board" : started ? "Your moves are still there" : `${g.rows}×${g.cols} board`}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 px-3 pb-1 pt-2">
        <Button asChild className={maker ? "min-w-0 flex-1 px-2" : "flex-1"}><Link {...startOf(g.id)} aria-label={`Play the full game of ${g.post.name}`}>Play the full game</Link></Button>
        {maker && <ChallengeButton game={{ kind: "game", id: g.post.id }} name={g.post.name} maker={{ name: maker.display_name || maker.username }} from={pageOf(g.post)} variant="secondary" className="min-w-0 flex-1 px-2" />}
        {maker
          ? <Button variant="outline" size="icon" aria-label="Show cover" title="Show cover" className={cn("shrink-0", !shown && "invisible")} onClick={() => onClose(at)}><Images /></Button>
          : <Button variant="outline" className={shown ? "" : "invisible"} onClick={() => onClose(at)}>Show cover</Button>}
      </div>
      <SocialRow post={g.post} given={g.counts} off={g.off} image={g.cover} />
    </article>
  );
});
