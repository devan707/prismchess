import { Link, useLocation } from "@tanstack/react-router";
import { AdminMenu, type AdminAction } from "@/components/admin/AdminMenu";
import { PostBody } from "@/components/announcements/PostBody";
import { Byline, TopicLabels } from "@/components/forum/parts";
import { OutsideGame } from "@/components/forum/OutsideGame";
import { ShowcaseChips } from "@/components/forum/Showcase";
import { MessageSquare, Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { TopicItem } from "@/lib/feed.functions";
import { openShare } from "@/lib/social-store";
import { when } from "@/lib/when";
import { short } from "@/lib/post";
import { videoIn } from "@/lib/post-media";
import { BoardInPost, MomentInPost, OwnGameInPost, SharedInPost } from "./Attached";
import { PostPictures, PostVideoPlayer } from "./PostMedia";
import { PostMenu } from "./PostMenu";
import { Reactions } from "./Reactions";
import type { ReactionCode } from "@/lib/reactions";

/** What goes with a post: a board, a game or a piece. */
export function WithPost({ topicId, card, board, own, joinTo }: { topicId: string; card: TopicItem["shared"]; board: TopicItem["board"]; own: string | null; joinTo?: string }) {
  const { href } = useLocation();
  if (board && !(board.own && joinTo)) return board.clip ? <MomentInPost topicId={topicId} meta={board} card={card} /> : <BoardInPost topicId={topicId} meta={board} />;
  if (card) return <SharedInPost card={card} />;
  if (!own && !board) return null;
  return (
    <OwnGameInPost
      topicId={topicId}
      name={own ?? board!.name}
      join={joinTo && <Button asChild variant="outline"><Link to={joinTo as never} search={{ redirect: href } as never}>Sign in to play</Link></Button>}
    />
  );
}

/** Heart and reactions, replies, and share, under every post. */
export function PostFoot({ post, title, replies, onTap, joinTo, here }: {
  post: TopicItem | { id: string; like_count: number; liked_by_me: boolean; reactions: TopicItem["reactions"]; mine: ReactionCode[] };
  title: string;
  replies: number;
  onTap: (code: ReactionCode | "heart") => void;
  joinTo?: string;
  /** Its own page, with the replies right below. */
  here?: boolean;
}) {
  const said = `${replies} ${replies === 1 ? "reply" : "replies"}`;
  const inside = <><MessageSquare className="h-4 w-4" aria-hidden /> {replies > 0 && short(replies)}</>;
  return (
    <div className="flex items-start justify-between gap-2 px-3 pb-2 pt-2">
      <div className="min-w-0 pt-1.5"><Reactions post={post} what="post" onTap={onTap} joinTo={joinTo} /></div>
      <div className="-mr-2 flex shrink-0">
        {here
          ? <a href="#replies" aria-label={said} className="act">{inside}</a>
          : <Link to="/forum/$topicId" params={{ topicId: post.id }} hash="replies" aria-label={said} className="act">{inside}</Link>}
        <button type="button" className="act" aria-label={`Share "${title}"`} onClick={() => openShare({ name: title, path: `/forum/${post.id}`, text: `${title}. See it on Prism Chess` })}><Share2 className="h-4 w-4" aria-hidden /></button>
      </div>
    </div>
  );
}

/** A player's post in the feed, whole, with what goes with it. */
export function PostCard({ post: p, onTap, joinTo, onBlocked, staff, isStaff }: {
  post: TopicItem;
  onTap: (code: ReactionCode | "heart") => void;
  joinTo?: string;
  onBlocked: () => void;
  isStaff: boolean;
  staff: AdminAction[];
}) {
  const open = { to: "/forum/$topicId" as const, params: { topicId: p.id } };
  // An older post came back because someone answered.
  const back = p.answered_at && Date.parse(p.answered_at) - Date.parse(p.created_at) > 6 * 3_600_000;
  const { video, words } = videoIn(p.body);
  // A game from elsewhere leads with its picture or video, like the other games. The words are short here.
  const outside = p.showcase.stage === "elsewhere" || p.showcase.stage === "idea";
  const media = <>
    {video && <div className="mt-3 px-3"><PostVideoPlayer video={video} /></div>}
    {p.pictures.length > 0 && <div className="mt-3 px-3"><PostPictures pictures={p.pictures} /></div>}
  </>;
  const text = <>
    {words && <div className={`mt-1 break-words text-foreground/85 ${outside ? "line-clamp-4" : ""}`}><PostBody body={p.cut ? `${words.replace(/\s+\S*$/, "")}…` : words} /></div>}
    {(p.cut || (outside && words.length > 220)) && <Link {...open} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-2">Read the rest</Link>}
  </>;
  return (
    <article className="prism-panel rounded-xl border">
      <div className="flex items-start gap-1 pl-3 pr-1 pt-2.5">
        <div className="min-w-0 flex-1"><Byline author={p.author} at={p.created_at} edited={p.edited} /></div>
        <AdminMenu show={isStaff} actions={staff} />
        {!joinTo && <span className="-mt-1.5"><PostMenu kind="topic" id={p.id} own={p.own} author={p.author_id} name={p.author?.name ?? "this player"} onBlocked={onBlocked} /></span>}
      </div>
      <div className="px-3 pt-2">
        <TopicLabels kind={null} featured={p.featured} />
        <ShowcaseChips stage={p.showcase.stage} playable={!!p.shared || !!p.own_board} test_question={p.showcase.test_question} />
        <h3 className="title-card break-words text-base"><Link {...open} className="hover:underline">{p.title}</Link></h3>
        {!outside && text}
      </div>
      {media}
      {outside ? (
        <div className="space-y-3 px-3 pt-2">
          {(words || p.cut) && <div>{text}</div>}
          {p.showcase.made_by && <p className="break-words text-sm"><span className="text-muted-foreground">Made by: </span>{p.showcase.made_by}</p>}
          {p.showcase.test_question && <p className="break-words text-sm"><span className="text-muted-foreground">The maker asks: </span>{p.showcase.test_question}</p>}
          <OutsideGame inFeed joinTo={joinTo} game={{ id: p.id, title: p.title, stage: p.showcase.stage, url: p.showcase.outside_url, card: p.shared, own_board: p.own_board, note: p.showcase.adaptation_note, score: p.score, rated: p.rated, tried: p.tried, opens: p.opens, mine: p.own }} />
        </div>
      ) : (
        <>
          {(p.board || p.shared || p.own_board) && <div className="mt-3 px-3"><WithPost topicId={p.id} card={p.shared} board={p.board} own={p.own_board} joinTo={joinTo} /></div>}
          {p.showcase.test_question && <p className="mt-3 break-words px-3 text-sm"><span className="text-muted-foreground">The maker asks: </span>{p.showcase.test_question}</p>}
        </>
      )}
      {back && <Link {...open} hash="replies" className="mx-3 mt-1 inline-flex min-h-11 items-center text-xs text-muted-foreground hover:text-foreground">New reply {when(p.answered_at!)}</Link>}
      <PostFoot post={p} title={p.title} replies={p.replies} onTap={onTap} joinTo={joinTo} />
    </article>
  );
}
