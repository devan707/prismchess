import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { LiveBoard } from "@/components/community/LiveBoard";
import { boardRoom, Room } from "@/components/community/OnSight";
import { fitsInCard, PieceBoard, withPicture } from "@/components/community/PieceBoard";
import { PieceInFeed } from "@/components/community/Attached";
import { Play, X } from "@/components/icons";
import { Prism, PrismPicker } from "@/components/social/Prisms";
import { Button } from "@/components/ui/button";
import type { Design, GameState } from "@/game/types";
import { readBoard } from "@/lib/feed.functions";
import { noteOutside, rateOutside } from "@/lib/outside.functions";
import { findPlayable } from "@/lib/playable";
import { pageOf } from "@/lib/post";
import { scoreOf, type Score } from "@/lib/rating";
import type { SharedCard } from "@/lib/shared-cards.server";
import { errorText } from "./parts";
import { OutsideLink } from "./Showcase";

export interface OutsideGameInfo {
  id: string;
  title: string;
  stage: string | null;
  url: string | null;
  card: SharedCard | null;
  /** A board of its maker's own that isn't shared. */
  own_board: string | null;
  note: string | null;
  score: Score;
  rated: number | null;
  tried: boolean;
  opens: number | null;
  mine: boolean;
}

/** A game from elsewhere, or an idea: its demo on a board right here, the way to its own page, and a rating. */
export function OutsideGame({ game: g, joinTo, inFeed }: { game: OutsideGameInfo; joinTo?: string; /** Its tools are on its own page. */ inFeed?: boolean }) {
  const demo = !!g.card || !!g.own_board;
  const note = useServerFn(noteOutside);
  const [on, setOn] = useState(false);
  const [tried, setTried] = useState(g.tried || g.rated !== null);
  useEffect(() => { if (g.tried) setTried(true); }, [g.tried]);
  /** A rating waits for this, so a quick one isn't turned down. */
  const telling = useRef<Promise<unknown>>(Promise.resolve());
  const say = useCallback((how: "opened" | "tried") => {
    setTried(true);
    telling.current = note({ data: { topicId: g.id, how } }).catch(() => setTried(false)); // they can open it again
  }, [note, g.id]);
  const moved = useCallback(() => say("tried"), [say]);
  return (
    <div className="space-y-3">
      {on && <Demo g={g} joinTo={joinTo} onMoved={moved} onClose={() => setOn(false)} />}
      {(demo && !on) || g.url ? (
        <div className="flex flex-wrap gap-2">
          {demo && !on && <Button className="min-h-11 flex-1" onClick={() => setOn(true)}><Play /> Try the demo</Button>}
          <OutsideLink url={g.url} playable={demo} onOpen={() => say("opened")} />
        </div>
      ) : null}
      {g.mine && inFeed && !demo && <p className="text-sm text-muted-foreground">Want players to try it right here? <Link to="/forum/$topicId" params={{ topicId: g.id }} className="font-medium text-foreground underline underline-offset-2">Add a demo</Link></p>}
      {g.mine && g.opens !== null && <p className="text-sm text-muted-foreground"><b className="font-semibold text-foreground">{g.opens}</b> {g.opens === 1 ? "person" : "people"} opened your game from Prism Chess.</p>}
      {!g.mine && (g.stage === "elsewhere" || demo) && <Rate g={g} can={tried} told={() => telling.current} joinTo={joinTo} demo={demo} />}
    </div>
  );
}

function Demo({ g, joinTo, onMoved, onClose }: { g: OutsideGameInfo; joinTo?: string; onMoved: () => void; onClose: () => void }) {
  const { href } = useLocation();
  const piece = g.card?.piece, post = g.card?.post;
  const def = useMemo(() => (piece ? withPicture(piece.def, piece.image_url) : null), [piece]);
  return (
    <div role="group" aria-label={`Demo of ${g.title}`} className="rounded-xl border p-2.5">
      <div className="-mt-1.5 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm"><span className="mr-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium">Demo</span>
          {post ? <Link {...({ to: pageOf(post) } as { to: "/" })} className="hover:underline">{post.name}</Link> : g.own_board}</p>
        <button type="button" data-quiet aria-label="Close the demo" onClick={onClose} className="-mr-1.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      {g.note && <p className="mb-2 break-words text-sm text-muted-foreground">Different here: {g.note}</p>}
      <div className="mx-auto max-w-[min(100%,62svh)]">
        {def && post ? (fitsInCard(def) ? <PieceBoard def={def} onMove={onMoved} /> : <PieceInFeed post={post} def={piece!.def} image={piece!.image_url} />)
          : g.own_board && joinTo ? <Button asChild variant="outline"><Link to={joinTo as never} search={{ redirect: href } as never}>Sign in to play</Link></Button>
          : <DemoGame key={g.id} g={g} onMoved={onMoved} />}
      </div>
    </div>
  );
}

/** Demos somebody started, for as long as the app stays open. */
const games = new Map<string, GameState>();
function DemoGame({ g, onMoved }: { g: OutsideGameInfo; onMoved: () => void }) {
  const [design, setDesign] = useState<Design | "gone" | null>(null);
  const post = g.card?.post;
  const id = post && `${post.kind === "game" ? "published" : "builtin"}:${post.slug}`;
  useEffect(() => {
    let alive = true;
    (id ? findPlayable(id) : readBoard({ data: { topicId: g.id } })).then((x) => { if (alive) setDesign(x?.design ?? "gone"); }).catch(() => { if (alive) setDesign("gone"); });
    return () => { alive = false; };
  }, [id, g.id]);
  const put = useCallback((s: GameState | null) => {
    if (!s) { games.delete(g.id); return; }
    if (!games.has(g.id)) onMoved();
    games.set(g.id, s);
  }, [g.id, onMoved]);
  if (!design) return <Room shape={boardRoom(8, 8)} />;
  if (design === "gone") return <p role="status" className="py-4 text-sm text-muted-foreground">This demo isn't here anymore.</p>;
  return <LiveBoard design={design} countsAs={null} keep={{ state: games.get(g.id) ?? null, put }} />;
}

function Rate({ g, can, told, joinTo, demo }: { g: OutsideGameInfo; can: boolean; told: () => Promise<unknown>; joinTo?: string; demo: boolean }) {
  const { href } = useLocation();
  const rate = useServerFn(rateOutside);
  const [mine, setMine] = useState(g.rated ?? 0);
  const [score, setScore] = useState(g.score);
  const [open, setOpen] = useState(false);
  const give = async (n: number) => {
    const was = mine;
    setMine(n);
    try { await told(); setScore(await rate({ data: { topicId: g.id, prisms: n } })); setOpen(false); toast.success("Thanks for rating it."); }
    catch (e) { setMine(was); toast.error(errorText(e)); }
  };
  const average = scoreOf(score), look = "act -ml-2 px-2";
  const words = mine ? `You gave it ${mine} out of 5` : "Rate it";
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        {joinTo ? <Link to={joinTo as never} search={{ redirect: href } as never} className={look}><Prism className="h-4 w-4" /> Sign in to rate it</Link>
          : <button type="button" aria-expanded={open} className={look} onClick={() => (can ? setOpen(!open) : toast.message(`${demo ? (g.url ? "Open the game or try the demo" : "Try the demo") : "Open the game"} first, then say how it was.`))}><Prism lit={!!mine} className="h-4 w-4" /> {words}</button>}
        {average && <p className="text-sm text-muted-foreground" aria-label={`Rated ${average} out of 5 by ${score.count} players`}><span className="text-foreground">{average}</span>/5 from {score.count} players</p>}
      </div>
      {open && <PrismPicker value={mine} onPick={(n) => void give(n)} name={g.title} />}
    </div>
  );
}
