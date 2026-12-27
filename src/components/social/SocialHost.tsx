import { useNavigate, useRouterState } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Heart, MessageSquare, MessagesSquare, X } from "@/components/icons";
import { AfterGame } from "@/components/social/AfterGame";
import { CommentThread } from "@/components/social/CommentThread";
import { Prism } from "@/components/social/Prisms";
import { ShareDialog } from "@/components/social/ShareDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useAboveKeyboard } from "@/hooks/useAboveKeyboard";
import { useBackCloses } from "@/hooks/useBackCloses";
import { pickUp, type Unfinished } from "@/lib/after-sign-in";
import { pageOf, postKey, short, type Post } from "@/lib/post";
import { closeComments, closeJoin, closeRating, closeShare, comeBackTo, like, NONE, openComments, openRating, openShare, usePost, useSocial, useViewer } from "@/lib/social-store";

const ShareMine = lazy(() => import("@/components/designer/ShareMine"));

/** What lies over a page when someone taps a comment, a share button, or a heart without an
 *  account. One of each for the whole app, so the page underneath never moves. */
export function SocialHost() {
  const { sheet, answering, rating, sharing, mine, join } = useSocial();
  const navigate = useNavigate();
  usePickUp();
  useEffect(() => {
    const go = () => void navigate({ to: "/liked" });
    window.addEventListener("pc:liked-list", go);
    return () => window.removeEventListener("pc:liked-list", go);
  }, [navigate]);
  return (
    <>
      <RatingBox rating={sheet || join ? null : rating} />
      <CommentsSheet post={sheet} answering={answering} />
      <ShareDialog sharing={sharing} onClose={closeShare} />
      <JoinBox join={join} />
      {mine && <Suspense><ShareMine key={mine.savedId ?? mine.name} game={mine} /></Suspense>}
    </>
  );
}

/** The last one stays drawn while it slides away. */
function useLast<T>(now: T | null): T | null {
  const last = useRef<T | null>(null);
  if (now) last.current = now;
  return last.current;
}

/** Rating a game where there's no end box around: after a quest, or back from signing in. */
function RatingBox({ rating }: { rating: { post: Post; prisms: number } | null }) {
  const it = useLast(rating);
  const { pathname } = useRouterState({ select: (s) => s.location });
  useBackCloses(!!rating, closeRating);
  useEffect(() => closeRating, [pathname]);
  return (
    <Dialog open={!!rating} onOpenChange={(o) => { if (!o) closeRating(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display [overflow-wrap:anywhere]">{it?.post.name}</DialogTitle>
          <DialogDescription className="sr-only">Your rating, and a word about it</DialogDescription>
        </DialogHeader>
        {it && <AfterGame post={it.post} tapped={it.prisms} className="border-t-0 pt-0" />}
      </DialogContent>
    </Dialog>
  );
}

function CommentsSheet({ post, answering }: { post: Post | null; answering: { id: string; name: string } | null }) {
  const open = !!post;
  const it = useLast(post);
  const { pathname } = useRouterState({ select: (s) => s.location });
  const room = useAboveKeyboard(open);
  useBackCloses(open, closeComments);
  // A name tapped in here opens that player's page, and signing in another. The page goes
  // first and this after it: the other way round, the back step it saves would undo the way there.
  useEffect(() => closeComments, [pathname]);
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) closeComments(); }}>
      <SheetContent
        side="bottom"
        onOpenAutoFocus={(e) => e.preventDefault()}
        style={room ? { bottom: room.bottom, height: Math.max(220, room.height - 12) } : undefined}
        className="mx-auto flex h-[82dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0 [&>button:first-child]:hidden"
      >
        {it && <SheetHead post={it} />}
        {it && <CommentThread key={postKey(it)} post={it} sheet answering={answering} />}
      </SheetContent>
    </Sheet>
  );
}

function SheetHead({ post }: { post: Post }) {
  const navigate = useNavigate();
  const { comments } = usePost(post);
  return (
    <div className="flex items-center gap-2 border-b py-1 pl-4 pr-1">
      <div className="min-w-0 flex-1">
        <SheetTitle className="truncate">{comments ? `${short(comments)} ${comments === 1 ? "comment" : "comments"}` : "Comments"}</SheetTitle>
        <SheetDescription asChild>
          <button type="button" className="block max-w-full cursor-pointer truncate text-xs hover:text-foreground hover:underline"
            onClick={() => { if (window.location.pathname === pageOf(post)) closeComments(); else void navigate({ to: pageOf(post) as never }); }}>{post.name}</button>
        </SheetDescription>
      </div>
      <SheetClose className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <X className="h-5 w-5" /><span className="sr-only">Close</span>
      </SheetClose>
    </div>
  );
}

const JOIN = {
  like: { icon: Heart, title: (n: string) => `Sign in to like ${n}` },
  comment: { icon: MessageSquare, title: () => "Sign in to join the conversation" },
  share: { icon: MessagesSquare, title: () => "Sign in to post in the forum" },
  rate: { icon: Prism, title: () => "Sign in to keep your rating" },
};

/** Liking and writing need an account. It says so, and brings them back to where they were. */
function JoinBox({ join }: { join: Omit<Unfinished, "at" | "path" | "y"> | null }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const it = useLast(join);
  if (!it) return null;
  const { icon: Icon, title } = JOIN[it.act];
  const setup = viewer === "setup";
  const go = () => {
    const back = comeBackTo(it);
    closeJoin();
    closeShare();
    void navigate({ to: setup ? "/onboarding" : "/auth", search: { redirect: back } as never });
  };
  return (
    <Dialog open={!!join} onOpenChange={(o) => { if (!o) closeJoin(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <Icon className="mb-1 h-7 w-7 text-heart" aria-hidden />
          <DialogTitle className="font-display [overflow-wrap:anywhere]">{setup ? "Finish your account first" : title(it.post.name)}</DialogTitle>
          <DialogDescription>
            {setup ? "Pick a name and agree to the terms." : "An account is free."} You'll come right back here{it.act === "comment" ? ", and what you wrote is kept" : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Button className="h-11 w-full" onClick={go}>{setup ? "Finish my account" : "Sign in or make an account"}</Button>
          <Button variant="ghost" className="h-11 w-full" onClick={closeJoin}>Not now</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Picks up what someone was doing when they were asked to sign in. */
function usePickUp() {
  const viewer = useViewer();
  const { pathname } = useRouterState({ select: (s) => s.location });
  const [todo, setTodo] = useState<Unfinished | null>(null);
  useEffect(() => {
    if (viewer !== "player") return;
    const left = pickUp(pathname);
    if (left?.act === "rate") { if (left.prisms) void openRating(left.post, left.prisms); }
    else setTodo(left);
  }, [viewer, pathname]);

  useEffect(() => {
    if (!todo) return;
    const { act, post } = todo;
    const key = postKey(post);
    const start = Date.now();
    let timer = 0;
    // The heart needs no card on the page to count.
    if (act === "like") void like(post, NONE, true).then((ok) => { if (ok) toast.success(`You liked ${post.name}`); });
    const show = (el: Element | null) => {
      if (el) el.scrollIntoView({ block: "center" }); else window.scrollTo(0, todo.y);
      if (act === "share") openShare({ post, name: post.name, path: pageOf(post) });
      if (act === "comment") {
        if (el?.matches("[data-comments]")) el.querySelector("textarea")?.focus();
        else openComments(post);
      }
      setTodo(null);
    };
    // The card can take a moment to load.
    const look = () => {
      const el = (act === "comment" ? document.querySelector(`[data-comments="${key}"]`) : null) ?? document.querySelector(`[data-social="${key}"]`);
      if (el || Date.now() - start > 6_000) return show(el);
      timer = window.setTimeout(look, 150);
    };
    look();
    return () => clearTimeout(timer);
  }, [todo]);
}
