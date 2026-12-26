import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { did } from "@/lib/levels";
import { createTopic } from "@/lib/forum.functions";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AppShell } from "@/components/shell/AppShell";
import { errorText, PostingAs } from "@/components/forum/parts";
import { FirstPost } from "@/components/prompts/FirstPost";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Check, Gamepad2, Sparkles, Swords, X } from "@/components/icons";
import { toast } from "sonner";
import { SharedInPost } from "@/components/community/Attached";
import { BoardPicker, type PickedBoard } from "@/components/community/BoardPicker";
import { forgetFeed } from "@/components/community/feed-store";
import { LiveBoard } from "@/components/community/LiveBoard";
import { PiecePicker } from "@/components/community/PiecePicker";
import { GameCover } from "@/components/GameCover";
import { GamePicker } from "@/components/play/GamePicker";
import type { GamePick } from "@/lib/game-picks";
import { findPlayable } from "@/lib/playable";
import type { Post } from "@/lib/post";
import type { SharedCard } from "@/lib/shared-cards.server";

type Kind = "board" | "game" | "piece";
const KINDS = [
  { kind: "board", label: "Board", Icon: Gamepad2 },
  { kind: "game", label: "Game", Icon: Swords },
  { kind: "piece", label: "Piece", Icon: Sparkles },
] as const;

export const Route = createFileRoute("/_authenticated/forum/new")({
  head: () => ({ meta: [{ title: "New post · Prism Chess" }] }),
  // ?add=board: straight to picking what goes with it.
  validateSearch: (s: Record<string, unknown>): { add?: Kind } => {
    const add = KINDS.find((k) => k.kind === s.add)?.kind;
    return add ? { add } : {};
  },
  component: NewTopicPage,
});

const SHARE_KEY = "forum:pendingShare";
/** A board of their own, or a game or piece that everyone can open. */
type PendingShare = { name: string; design?: unknown; post?: Post; /** How it looks, when that is known. */ card?: SharedCard };

/** What someone chose to post, left here by the share box. */
function readShare(): PendingShare | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHARE_KEY) ?? "null") as PendingShare | null;
    return (parsed?.design || parsed?.post?.id) && typeof parsed.name === "string" ? { ...parsed, name: parsed.name.slice(0, 80) } : null;
  } catch {
    return null;
  }
}

function NewTopicPage() {
  const navigate = useNavigate();
  const create = useServerFn(createTopic);
  const { isModOrAdmin } = useIsAdmin();
  const { add } = Route.useSearch();
  const [share, setShare] = useState<PendingShare | null>(readShare);
  const [board, setBoard] = useState<PickedBoard | null>(null);
  const [picking, setPicking] = useState<Kind | null>(share ? null : (add ?? null));
  const [title, setTitle] = useState(share?.name ?? "");
  const [body, setBody] = useState(share?.post ? `Take a look at ${share.name}.` : "");
  const [featured, setFeatured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ name: string } | null>(null);
  const added = !!share || !!board;

  useEffect(() => {
    supabase.rpc("get_my_profile").then(({ data }) => {
      const p = data as { username?: string; display_name?: string | null } | null;
      if (p?.username) setMe({ name: p.display_name || p.username });
    });
  }, []);

  const clear = () => {
    setShare(null);
    setBoard(null);
    localStorage.removeItem(SHARE_KEY);
  };
  const put = (what: { share?: PendingShare; board?: PickedBoard }) => {
    clear();
    setShare(what.share ?? null);
    setBoard(what.board ?? null);
    setPicking(null);
  };
  const pickGame = async (g: GamePick) => {
    setPicking(null);
    try {
      const game = await findPlayable(g.id);
      if (!game) throw new Error("That game isn't here anymore.");
      const [kind, id] = [game.id.slice(0, game.id.indexOf(":")), game.id.slice(game.id.indexOf(":") + 1)];
      // One of their own that isn't shared goes along whole.
      if (kind === "saved") return put({ share: { name: game.name.slice(0, 80), design: game.design } });
      const post: Post = { kind: kind === "builtin" ? "builtin" : "game", id, slug: kind === "builtin" ? id : (game.page?.split("/").pop() ?? id), name: game.name };
      put({ share: { name: game.name.slice(0, 80), post, card: { post, line: game.description ?? "", by: null, cover: game.cover ?? null, piece: null } } });
    } catch (e) { toast.error(errorText(e)); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await create({
        data: {
          title: title.trim(),
          body: body.trim(),
          isFeatured: featured,
          sharedDesign: share?.design ? { design: share.design, name: share.name } : undefined,
          shared: share?.post ? ({ kind: share.post.kind, id: share.post.id } as never) : undefined,
          board: board ? { source: board.source, id: board.id, move: board.move, puzzle: board.puzzle } : undefined,
        },
      });
      localStorage.removeItem(SHARE_KEY);
      forgetFeed();
      did("You started a topic");
      void navigate({ to: "/forum/$topicId", params: { topicId: id }, replace: true });
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  };

  return (
    <AppShell title="New post" back="/discover" width="narrow">
      <form onSubmit={submit} className="space-y-4">
        <FirstPost writing />
        <div className="space-y-1.5">
          <Label htmlFor="title">Title</Label>
          <Input id="title" required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="body">What do you want to say?{added && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
          <Textarea id="body" required={!added} maxLength={8000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        <div className="space-y-2">
          {added ? (
            <>
              <div className="flex items-center justify-between gap-2 pl-1">
                <span className="flex min-w-0 items-center gap-1.5 text-sm"><Check className="h-4 w-4 shrink-0" aria-hidden /> Added to your post</span>
                <Button type="button" variant="ghost" onClick={clear}><X /> Remove</Button>
              </div>
              {board ? <LiveBoard design={board.design} moves={board.moves} puzzle={board.puzzle} />
                : share?.card ? <SharedInPost card={share.card} />
                : <GameCover as="p" id={share!.post ? `pub:${share!.post.id}` : "mine"} name={share!.name} className="aspect-[16/10] rounded-xl border" />}
            </>
          ) : (
            <>
              <p id="add" className="px-1 text-sm font-medium">Add something to it</p>
              <div role="group" aria-labelledby="add" className="grid grid-cols-3 gap-2">
                {KINDS.map(({ kind, label, Icon }) => <button key={kind} type="button" className="pick" onClick={() => setPicking(kind)}><Icon className="h-4 w-4" aria-hidden /> {label}</button>)}
              </div>
              <p className="px-1 text-xs text-muted-foreground">A board from a game you played, a whole game, or a piece you made. People can play it right in your post.</p>
            </>
          )}
        </div>
        {isModOrAdmin && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox checked={featured} onCheckedChange={(v) => setFeatured(v === true)} />
            Mark as featured
          </label>
        )}
        <PostingAs me={me} />
        <Button type="submit" className="w-full" disabled={busy || title.trim().length < 3 || !(body.trim() || added)}>
          {busy ? "Posting…" : "Post"}
        </Button>
      </form>
      {picking === "board" && <BoardPicker onPick={(b) => put({ board: b })} onClose={() => setPicking(null)} />}
      {picking === "game" && <GamePicker chosen="" onPick={(g) => void pickGame(g)} onClose={() => setPicking(null)} />}
      {picking === "piece" && <PiecePicker onPick={(card) => put({ share: { name: card.post.name, post: card.post, card } })} onClose={() => setPicking(null)} />}
    </AppShell>
  );
}
