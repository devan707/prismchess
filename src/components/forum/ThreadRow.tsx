import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { GameCover } from "@/components/GameCover";
import { EyeOff, Heart, MessageSquare, Pin } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { NpcTag } from "@/components/social/NpcTag";
import type { PieceDef } from "@/game/types";
import type { ForumThread } from "@/lib/forum.functions";
import { sectionLabel } from "@/lib/forum-sections";
import { short } from "@/lib/post";
import { when } from "@/lib/when";
import { Avatar } from "./parts";

const TAG = "rounded bg-primary/15 px-1.5 font-medium text-foreground";
const THUMB = "h-14 w-14 shrink-0 overflow-hidden rounded-md border";

function Picture({ thumb }: { thumb: NonNullable<ForumThread["thumb"]> }) {
  if (thumb.kind === "picture") return <img src={thumb.src} alt="" loading="lazy" className={`${THUMB} object-cover`} />;
  if (thumb.kind === "ours") return <span aria-hidden className={THUMB}><GameCover bare name="" id={thumb.id} src={menuPicture(thumb.id)} className="h-full w-full" /></span>;
  const own = thumb.def as unknown as PieceDef, def: PieceDef = { ...own, imageUrl: thumb.image ?? own.imageUrl };
  return <span aria-hidden className={`${THUMB} flex items-center justify-center bg-piece-tile text-4xl`}><PieceById id={def.id} color="w" def={def} /></span>;
}

const replies = (n: number) => `${n} ${n === 1 ? "reply" : "replies"}`;

/** One thread in a list: what it's about, who started it, and who said something last. */
export function ThreadRow({ t, topic, staff }: { t: ForumThread; /** Which topic it's in, where the list has more than one. */ topic?: boolean; staff?: ReactNode }) {
  const last = t.last_reply;
  return (
    <li className="relative flex items-start gap-3 px-3 py-3 transition hover:bg-accent/50 sm:px-4">
      <Avatar author={t.author} className="mt-0.5 h-9 w-9 text-sm" />
      <div className="min-w-0 flex-1">
        <h3 className="font-body text-[0.9375rem] font-semibold leading-snug tracking-normal">
          {/* The whole row opens it. */}
          <Link to="/forum/$topicId" params={{ topicId: t.id }} className="line-clamp-2 break-words after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
            {t.is_pinned && <><Pin className="mr-1.5 inline h-3.5 w-3.5 align-[-0.1em] text-muted-foreground" aria-hidden /><span className="sr-only">Pinned: </span></>}
            {t.hidden && <><EyeOff className="mr-1.5 inline h-3.5 w-3.5 align-[-0.1em] text-muted-foreground" aria-hidden /><span className="sr-only">Hidden: </span></>}
            {t.title}
          </Link>
        </h3>
        <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs leading-5 text-muted-foreground">
          <span className="max-w-full truncate">{t.author?.name ?? "Former player"}</span>
          {t.author?.npc && <NpcTag />}
          <span>· <time dateTime={t.created_at}>{when(t.created_at)}</time></span>
          {topic && <span>· {sectionLabel(t.section)}</span>}
          {t.is_featured && <span className={TAG}>Featured</span>}
          {t.tests && <span className={TAG}>Wants testers</span>}
        </p>
        <p className="mt-0.5 flex min-w-0 items-center gap-3 text-xs leading-5 text-muted-foreground lg:hidden">
          <span className="inline-flex shrink-0 items-center gap-1"><MessageSquare className="h-3.5 w-3.5" aria-hidden />{last || t.reply_count ? short(t.reply_count) : "No replies yet"}{t.reply_count > 0 && <span className="sr-only"> {t.reply_count === 1 ? "reply" : "replies"}</span>}</span>
          {last && <span className="min-w-0 truncate">{last.name} answered {when(last.at)}</span>}
          {t.like_count > 0 && <span className="inline-flex shrink-0 items-center gap-1"><Heart className="h-3.5 w-3.5" aria-hidden />{short(t.like_count)}<span className="sr-only"> {t.like_count === 1 ? "like" : "likes"}</span></span>}
        </p>
      </div>
      {t.thumb && <Picture thumb={t.thumb} />}
      <div className="hidden w-44 shrink-0 self-center text-xs leading-5 text-muted-foreground lg:block">
        <p className="text-sm text-foreground">{t.reply_count ? replies(t.reply_count) : "No replies yet"}</p>
        {last && <p className="truncate">{last.name}, {when(last.at)}</p>}
        {t.like_count > 0 && <p>{t.like_count} {t.like_count === 1 ? "like" : "likes"}</p>}
      </div>
      {staff && <div className="relative z-10 -my-1.5 -mr-2 shrink-0">{staff}</div>}
    </li>
  );
}
