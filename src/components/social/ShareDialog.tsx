import { useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CoverEditor } from "@/components/art/CoverEditor";
import { OriginalLink } from "@/components/designer/OriginalLink";
import { getMyArt } from "@/lib/art.functions";
import { coverOffer, publishCoveredGame } from "@/lib/cover-offer.functions";
import { useQueryClient } from "@tanstack/react-query";
import { SHOWCASE_CATEGORY } from "@/lib/updates";
import { Download, Link as LinkIcon, MessagesSquare, Pencil, Plus, Share2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STANDARD_ID } from "@/game/standard";
import { useMyCode, withCode } from "@/lib/friend-link";
import { FRIEND_LINE } from "@/lib/shards";
import { shareImagePath, shareTargets } from "@/lib/share";
import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";
import { ChallengeMailLine } from "@/components/prompts/TurnAlerts";
import { StayInTouchLine } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { PostInTopic } from "@/components/social/PostInTopic";
import { canAct, type Sharing } from "@/lib/social-store";

const ShareWords = lazy(() => import("@/components/social/ShareWords"));

function usualImage(path: string): string | undefined {
  if (path === "/chess") return shareImagePath("v", STANDARD_ID);
  const story = /^\/(?:quests|realms)\/([^/?#]+)/.exec(path)?.[1];
  if (story) return (questOf(story) ?? realmOf(story))?.share;
  const m = /^\/(v|g|pieces)\/([^/?#]+)/.exec(path);
  return m ? shareImagePath(m[1] === "pieces" ? "p" : (m[1] as "v" | "g"), decodeURIComponent(m[2])) : undefined;
}

/** One share box for games, variants and pieces: the picture people will see, the phone's
 *  own share menu, the big networks, a plain link, and the forum here. */
export function ShareDialog({ sharing, onClose }: { sharing: Sharing | null; onClose: () => void }) {
  // The last one stays drawn while the box fades away.
  const last = useRef(sharing);
  if (sharing) last.current = sharing;
  const it = last.current;
  return (
    <Dialog open={!!sharing} onOpenChange={(o) => { if (!o) onClose(); }}>
      {it && <Box key={it.post?.id ?? it.path} {...it} onClose={onClose} />}
    </Dialog>
  );
}

function Box({ name, path, post, fresh, onClose, ...given }: Sharing & { onClose: () => void }) {
  const touch = useStayInTouch("later", !!fresh);
  const text = given.text ?? (path.startsWith("/pieces/") ? `Meet ${name}, a chess piece made on Prism Chess` : `Play ${name} on Prism Chess`);
  const image = given.image ?? usualImage(path);
  const [origin, setOrigin] = useState("");
  const [canNative, setCanNative] = useState(false);
  const [imageOk, setImageOk] = useState(true);
  useEffect(() => {
    setOrigin(window.location.origin);
    setCanNative(typeof navigator.share === "function");
  }, []);
  const code = useMyCode();
  const url = withCode(`${origin}${path}`, code);
  const [inTopic, setInTopic] = useState(false);
  const navigate = useNavigate();
  const [words, setWords] = useState(false);
  // Right after it went out, a game without a cover gets one first. It's live already, so closing this loses nothing.
  const gameId = fresh && post?.kind === "game" ? post.id : null;
  const [step, setStep] = useState<"look" | "cover" | "share">(gameId ? "look" : "share");
  const [covered, setCovered] = useState(false);
  const [privateGame, setPrivateGame] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const queryClient = useQueryClient();
  const art = useServerFn(getMyArt);
  const offer = useServerFn(coverOffer);
  const publish = useServerFn(publishCoveredGame);
  useEffect(() => {
    if (!gameId) return;
    let alive = true;
    Promise.all([art({ data: { kind: "cover", targetId: gameId } }), offer({ data: { gameId } })]).then(([a, deal]) => {
      if (alive) { setPrivateGame(deal.draft); setStep(!deal.draft && a?.status === "approved" ? "share" : "cover"); }
    }).catch(() => { if (alive) setLoadError(true); });
    return () => { alive = false; };
  }, [art, offer, gameId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const native = async () => {
    try {
      await navigator.share({ title: `${name} on Prism Chess`, text, url });
      onClose();
    } catch {
      /* closed the menu */
    }
  };

  /** The forum needs an account. It asks for one, and comes back to this box. */
  const toForum = async (where: "new" | "topic") => {
    if (!post || !(await canAct("share", post))) return;
    if (where === "topic") return setInTopic(true);
    try { localStorage.setItem("forum:pendingShare", JSON.stringify({ post, name })); } catch { /* storage full */ }
    onClose();
    void navigate({ to: "/forum/new", search: post.kind === "builtin" ? {} : { section: SHOWCASE_CATEGORY } });
  };

  if (inTopic && post) return <DialogContent className="flex max-h-[min(40rem,calc(100dvh-2rem))] flex-col sm:max-w-md"><PostInTopic post={post} name={name} onBack={() => setInTopic(false)} onClose={onClose} /></DialogContent>;
  if (step !== "share") return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="pr-6 font-display [overflow-wrap:anywhere]">{privateGame ? `Give ${name} a cover before publishing` : `${name} is live. Give it a cover`}</DialogTitle>
        <DialogDescription>{privateGame ? "Step 2 of 3: Cover. Your game is saved privately. After approval, publish it and tell people." : "It's the first thing players see. This is how it looks now."}</DialogDescription>
      </DialogHeader>
      {step === "look" || !gameId ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">{loadError ? "Couldn't check your cover. Close this window and open your game from Create to continue." : "One moment…"}</p> : (
        <>
          <CoverEditor bare gameId={gameId} gameName={name} onCover={setCovered} />
          <OriginalLink gameId={gameId} />
          {privateGame ? <>
            <Button className="min-h-11 w-full" disabled={!covered || publishing} onClick={async () => {
              setPublishing(true);
              try { await publish({ data: { gameId } }); await queryClient.invalidateQueries(); setPrivateGame(false); setStep("share"); toast.success("Your game is public. Time to tell people."); }
              catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't publish it."); }
              finally { setPublishing(false); }
            }}>{publishing ? "Publishing…" : "Step 3: Publish and tell people"}</Button>
            <Button className="min-h-11 w-full" variant="ghost" onClick={onClose}>Save privately and finish later</Button>
          </> : <Button className="h-11 w-full" variant={covered ? "default" : "ghost"} onClick={() => setStep("share")}>{covered ? "Next: tell people" : "Skip for now"}</Button>}
        </>
      )}
    </DialogContent>
  );
  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="pr-6 font-display [overflow-wrap:anywhere]">Share {name}</DialogTitle>
        <DialogDescription>{code ? FRIEND_LINE : "Anyone with the link can open it. No account needed."}</DialogDescription>
      </DialogHeader>
      {image && imageOk && (
        <img
          src={image}
          alt={`The picture people will see for ${name}`}
          width={1200}
          height={630}
          className="h-auto w-full rounded-md border"
          onError={() => setImageOk(false)}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        {canNative && <Button className="h-11" onClick={native}><Share2 /> Share</Button>}
        <Button className={canNative ? "h-11" : "col-span-2 h-11"} variant={canNative ? "outline" : "default"} onClick={copy}><LinkIcon /> Copy link</Button>
        {shareTargets(url, text).map((t) => (
          <Button key={t.label} asChild variant="outline" className="h-11">
            <a href={t.href} target="_blank" rel="noreferrer noopener">{t.label}</a>
          </Button>
        ))}
        {image && imageOk && (
          <Button asChild variant="ghost" className="col-span-2 h-11">
            <a href={image} download={`${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-prism-chess.${image.endsWith(".jpg") ? "jpg" : "png"}`}>
              <Download /> Save the picture
            </a>
          </Button>
        )}
      </div>
      {post && post.kind !== "builtin" && (
        <section aria-label="Ready-made post" className="space-y-2 border-t pt-3">
          {words
            ? <Suspense fallback={<p role="status" className="py-4 text-center text-sm text-muted-foreground">Writing it…</p>}><ShareWords post={post} url={url} /></Suspense>
            : <Button variant="secondary" className="h-11 w-full" onClick={() => setWords(true)}><Pencil /> Write a post for me</Button>}
        </section>
      )}
      {post && (
        <section aria-label="In the forum" className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-medium">In the forum</h3>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" onClick={() => void toForum("new")}><Plus /> New thread</Button>
            <Button variant="outline" className="h-11" onClick={() => void toForum("topic")}><MessagesSquare /> Existing thread</Button>
          </div>
        </section>
      )}
      {fresh && post?.kind === "game" && <ChallengeMailLine />}
      {touch.offer && <StayInTouchLine touch={touch} text="Tell me when someone comments on it" />}
    </DialogContent>
  );
}
