import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { did } from "@/lib/levels";
import { createTopic } from "@/lib/forum.functions";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AppShell } from "@/components/shell/AppShell";
import { OwnWork } from "@/components/art/OwnWork";
import { errorText, PostingAs } from "@/components/forum/parts";
import { FirstPost } from "@/components/prompts/FirstPost";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Check, Gamepad2, ImagePlus, Sparkles, Swords, X } from "@/components/icons";
import { toast } from "sonner";
import { SharedInPost } from "@/components/community/Attached";
import { BoardPicker, type PickedBoard } from "@/components/community/BoardPicker";
import { forgetFeed } from "@/components/community/feed-store";
import { LiveBoard } from "@/components/community/LiveBoard";
import { PostVideoPlayer } from "@/components/community/PostMedia";
import { PiecePicker } from "@/components/community/PiecePicker";
import { GameCover } from "@/components/GameCover";
import { GamePicker } from "@/components/play/GamePicker";
import type { GamePick } from "@/lib/game-picks";
import { uploadArt, type ArtStatus } from "@/lib/art.functions";
import { playerNote } from "@/lib/picture-verdict";
import { wholePicture } from "@/lib/image-edit";
import { MOST_POST_PICTURES, POST_PICTURE_SIZE, videoIn } from "@/lib/post-media";
import { findPlayable } from "@/lib/playable";
import type { Post } from "@/lib/post";
import { emptyShowcase, OutsideField, showcaseInput, ShowcaseMore, showcaseProblem, StagePicker } from "@/components/forum/Showcase";
import { FeedPromise } from "@/components/forum/FeedPromise";
import { QUESTIONS } from "@/lib/feed-questions";
import { myOutsidePost, showcaseSpecial } from "@/lib/outside.functions";
import { STAGES, type Special, type Stage } from "@/lib/showcase";
import { FORUM_SECTIONS } from "@/lib/forum-sections";
import { playerSection, SHOWCASE_CATEGORY, type PlayerSection } from "@/lib/updates";
import type { SharedCard } from "@/lib/shared-cards.server";

type Kind = "board" | "game" | "piece";
const KINDS = [
  { kind: "board", label: "Board", Icon: Gamepad2 },
  { kind: "game", label: "Game", Icon: Swords },
  { kind: "piece", label: "Piece", Icon: Sparkles },
] as const;

export const Route = createFileRoute("/_authenticated/forum/new")({
  head: () => ({ meta: [{ title: "New thread · Prism Chess" }] }),
  // ?add=board: straight to picking what goes with it. ?section=dark-prism or help: the topic goes in that section.
  // ?stage=elsewhere: what kind of Showcase post. ?ask=3: a question from the feed, to answer.
  validateSearch: (s: Record<string, unknown>): { add?: Kind; section?: PlayerSection; stage?: Stage; ask?: number } => {
    const add = KINDS.find((k) => k.kind === s.add)?.kind;
    const section = playerSection(s.section);
    const stage = section === SHOWCASE_CATEGORY ? STAGES.find((x) => x.stage === s["stage"])?.stage : undefined;
    const ask = Number(s["ask"]);
    return { ...(add && { add }), ...(section && { section }), ...(stage && { stage }), ...(s["ask"] !== undefined && QUESTIONS[ask] && { ask }) };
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

/** A picture on its way into the post. */
type Pic = { url: string; blob: Blob; sent?: { id: string; status: ArtStatus; why: string | null } };

function NewTopicPage() {
  const navigate = useNavigate();
  const create = useServerFn(createTopic);
  const { isModOrAdmin } = useIsAdmin();
  const { add, section, stage, ask: asked } = Route.useSearch();
  const [share, setShare] = useState<PendingShare | null>(readShare);
  const [board, setBoard] = useState<PickedBoard | null>(null);
  const [picking, setPicking] = useState<Kind | null>(share ? null : (add ?? null));
  const [title, setTitle] = useState(share?.name ?? (asked === undefined ? "" : QUESTIONS[asked] ?? ""));
  const [body, setBody] = useState(share?.post ? `Take a look at ${share.name}.` : "");
  const [featured, setFeatured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ name: string } | null>(null);
  const added = !!share || !!board;
  const showing = section === SHOWCASE_CATEGORY;
  const [show, setShow] = useState(() => emptyShowcase(stage));
  const missing = showing ? showcaseProblem(show, added) : null;
  const here = showing && show.stage === "here";
  const upload = useServerFn(uploadArt);
  const file = useRef<HTMLInputElement>(null);
  const [pics, setPics] = useState<Pic[]>([]);
  const [own, setOwn] = useState(false);
  const latest = useRef(pics);
  latest.current = pics;
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);
  const [link, setLink] = useState("");
  const { video } = videoIn(link.trim() || body);
  const badLink = !!link.trim() && !videoIn(link.trim()).video;
  const said = [body.trim(), badLink ? "" : link.trim()].filter(Boolean).join("\n\n");
  const [special, setSpecial] = useState<Special | null>(null);
  useEffect(() => { if (showing) showcaseSpecial().then(setSpecial).catch(() => { /* the form works without it */ }); }, [showing]);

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

  const addPics = async (files: File[]) => {
    const room = MOST_POST_PICTURES - pics.length;
    if (files.length > room) toast.message(`A post can have ${MOST_POST_PICTURES} pictures.`);
    for (const f of files.slice(0, room)) {
      try {
        const blob = await wholePicture(f, POST_PICTURE_SIZE);
        setPics((all) => [...all, { url: URL.createObjectURL(blob), blob }].slice(0, MOST_POST_PICTURES));
        setOwn(false); // a new picture needs its own word
      } catch (e) { toast.error(errorText(e)); }
    }
  };
  const dropPic = (url: string) => { URL.revokeObjectURL(url); setPics((all) => all.filter((p) => p.url !== url)); };
  /** One at a time, so they keep their order. One already sent isn't sent again after a problem. */
  const sendPics = async () => {
    const sent: NonNullable<Pic["sent"]>[] = [];
    for (const p of pics) {
      if (!p.sent) {
        const form = new FormData();
        form.set("kind", "post");
        form.set("own", "yes"); // ticked under the pictures
        form.set("file", p.blob, "picture.jpg");
        const { id, status, why } = await upload({ data: form });
        p.sent = { id, status, why };
      }
      sent.push(p.sent);
    }
    return sent;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      // One post for each game keeps its likes and comments together. Asked before any picture is sent.
      if (showing && show.stage === "elsewhere" && !isModOrAdmin) {
        const was = await myOutsidePost({ data: { url: show.url } });
        if (was) {
          toast.message(`You already have a post for this game. Add what's new to "${was.title}".`);
          void navigate({ to: "/forum/$topicId", params: { topicId: was.id } });
          return;
        }
      }
      const sent = await sendPics();
      const { id } = await create({
        data: {
          title: title.trim(),
          body: said,
          isFeatured: featured,
          section,
          showcase: showing ? showcaseInput(show) : undefined,
          pictures: sent.length ? sent.map((p) => p.id) : undefined,
          sharedDesign: share?.design ? { design: share.design, name: share.name } : undefined,
          shared: share?.post ? ({ kind: share.post.kind, id: share.post.id } as never) : undefined,
          board: board ? { source: board.source, id: board.id, move: board.move, puzzle: board.puzzle } : undefined,
        },
      });
      localStorage.removeItem(SHARE_KEY);
      forgetFeed();
      const waiting = sent.filter((p) => p.status === "pending").length;
      for (const p of sent) if (p.status === "rejected") toast.message(playerNote("rejected", p.why));
      if (waiting) toast.message(waiting === 1 ? "Posted. We're looking at one picture first. It shows here once it's approved." : `Posted. We're looking at ${waiting} pictures first. They show here once they're approved.`);
      did("You started a thread");
      void navigate({ to: "/forum/$topicId", params: { topicId: id }, replace: true });
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  };

  return (
    <AppShell title={showing ? "Show your game" : "New thread"} back="/forum" width="narrow">
      <form onSubmit={submit} className="space-y-4">
        <FirstPost writing />
        <fieldset>
          <legend className="mb-1.5 px-1 text-sm font-medium">Topic</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FORUM_SECTIONS.filter((s) => s.value === "general" || playerSection(s.value)).map((s) => (
              <button key={s.value} type="button" className="pick px-1" aria-pressed={(section ?? "general") === s.value}
                onClick={() => void navigate({ to: "/forum/new", search: (was) => ({ ...was, section: playerSection(s.value), stage: undefined }), replace: true, resetScroll: false })}>{s.label}</button>
            ))}
          </div>
          <p className="mt-1.5 px-1 text-xs text-muted-foreground">{board && !section ? "With a board from your game, it goes in Game moments." : FORUM_SECTIONS.find((s) => s.value === (section ?? "general"))?.line}</p>
        </fieldset>
        {showing && <StagePicker value={show.stage} onChange={(stage) => setShow({ ...show, stage })} />}
        {showing && show.stage === "elsewhere" && <OutsideField value={show.url} onChange={(url) => setShow({ ...show, url })} />}
        <div className="space-y-1.5">
          <Label htmlFor="title">{showing ? "Its name" : "Title"}</Label>
          <Input id="title" required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="body">{showing ? "What's different from normal chess?" : "What do you want to say?"}{(added || pics.length > 0 || !!video) && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
          <Textarea id="body" required={!added && !pics.length && !video} maxLength={8000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          {showing && show.stage !== "here" && <p className="px-1 text-xs text-muted-foreground">The rules help people try it.</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="video">Video <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="video" type="url" inputMode="url" maxLength={300} placeholder="A YouTube link" value={link} aria-invalid={badLink} aria-describedby="video-help" onChange={(e) => setLink(e.target.value)} />
          <p id="video-help" className={`px-1 text-xs ${badLink ? "text-destructive" : "text-muted-foreground"}`}>{badLink ? "That isn't a YouTube video. Copy the link from its page or its Share button." : "A trailer or a bit of gameplay. It plays right in your post."}</p>
        </div>
        {video && <PostVideoPlayer key={video.id} video={video} />}
        {pics.length > 0 && (
          <ul aria-label="Your pictures" className="grid grid-cols-4 gap-2">
            {pics.map((p, i) => (
              <li key={p.url} className="relative">
                <img src={p.url} alt={`Picture ${i + 1}`} className="aspect-square w-full rounded-lg border object-cover" />
                <button type="button" aria-label={`Remove picture ${i + 1}`} disabled={busy} onClick={() => dropPic(p.url)}
                  className="absolute right-0 top-0 grid h-11 w-11 place-items-start justify-end p-1"><span className="grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white"><X className="h-4 w-4" aria-hidden /></span></button>
              </li>
            ))}
          </ul>
        )}
        {pics.length > 0 && <OwnWork checked={own} onChange={setOwn} many={pics.length > 1} disabled={busy} />}
        <input ref={file} type="file" accept="image/*" multiple aria-label="Pictures for your post" className="hidden"
          onChange={(e) => { void addPics([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <div className="space-y-2">
          {added ? (
            <>
              <div className="flex items-center justify-between gap-2 pl-1">
                <span className="flex min-w-0 items-center gap-1.5 text-sm"><Check className="h-4 w-4 shrink-0" aria-hidden /> Added to your post</span>
                <Button type="button" variant="ghost" onClick={clear}><X /> Remove</Button>
              </div>
              {pics.length < MOST_POST_PICTURES && <Button type="button" variant="outline" disabled={busy} onClick={() => file.current?.click()}><ImagePlus /> Add a picture too</Button>}
              {board ? <LiveBoard design={board.design} moves={board.moves} puzzle={board.puzzle} />
                : share?.card ? <SharedInPost card={share.card} />
                : <GameCover as="p" id={share!.post ? `pub:${share!.post.id}` : "mine"} name={share!.name} className="aspect-[16/10] rounded-xl border" />}
            </>
          ) : (
            <>
              <p id="add" className="px-1 text-sm font-medium">{here ? "Pick the game or piece" : showing ? "Add a piece or a version people can play here" : "Add something to it"}</p>
              <div role="group" aria-labelledby="add" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button type="button" className="pick" disabled={busy || pics.length >= MOST_POST_PICTURES} onClick={() => file.current?.click()}><ImagePlus className="h-4 w-4" aria-hidden /> Picture</button>
                {KINDS.filter((k) => !showing || k.kind !== "board").map(({ kind, label, Icon }) => <button key={kind} type="button" className="pick" onClick={() => setPicking(kind)}><Icon className="h-4 w-4" aria-hidden /> {label}</button>)}
              </div>
              {showing && !here && <p className="px-1 text-xs text-muted-foreground">It's optional, and you can add it later. People can try it right in your post.</p>}
              <p className="px-1 text-xs text-muted-foreground">{showing ? "Up to four pictures, 1 shard each." : <>Up to four pictures, 1 shard each. Or a board from a game you played, a whole game, or a piece you made, which people can play right in your post.</>}</p>
            </>
          )}
        </div>
        {showing && <ShowcaseMore d={show} onChange={(patch) => setShow({ ...show, ...patch })} />}
        {isModOrAdmin && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox checked={featured} onCheckedChange={(v) => setFeatured(v === true)} />
            Mark as featured
          </label>
        )}
        {showing && !here && <FeedPromise special={special} />}
        <PostingAs me={me} />
        {missing && <p className="px-1 text-sm text-muted-foreground">{missing}</p>}
        <Button type="submit" className="w-full" disabled={busy || title.trim().length < 3 || !(said || added || pics.length) || badLink || (pics.length > 0 && !own) || !!missing}>
          {busy ? "Posting…" : "Post"}
        </Button>
      </form>
      {picking === "board" && <BoardPicker onPick={(b) => put({ board: b })} onClose={() => setPicking(null)} />}
      {picking === "game" && <GamePicker chosen="" onPick={(g) => void pickGame(g)} onClose={() => setPicking(null)} />}
      {picking === "piece" && <PiecePicker onPick={(card) => put({ share: { name: card.post.name, post: card.post, card } })} onClose={() => setPicking(null)} />}
    </AppShell>
  );
}
