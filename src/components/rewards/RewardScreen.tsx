import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLight } from "@/components/give/Lit";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { useBackCloses } from "@/hooks/useBackCloses";
import { badgesOf } from "@/lib/badges";
import { chestOfSize, drawings, lightFor } from "@/lib/gifts";
import { LEVEL_POINTS, lookOf, newLook, TOP_LEVEL } from "@/lib/levels";
import { count } from "@/lib/shards";
import { rewardHow } from "./how";
import { seen, shardsLine, type RewardNews } from "./news";
import { playRun, type Run } from "./stage";

export interface Me { username: string; name: string; avatar: string | null; avatar_url: string | null }

/** The words and pictures of a run. `glow` is asked for when its part comes up. */
export function runOf(n: RewardNews, level: number, face: () => Node, glow: () => number): Run {
  const l = n.level, shards = shardsLine(n), badges = badgesOf(n.badges);
  return {
    gift: n.gift ? {
      shards: n.gift.everybody, line: `That's ${count(drawings(n.gift.everybody))} drawings for everyone.`,
      face, frame: lookOf(l?.from ?? level).frame, glowBefore: lightFor(n.gift.light - n.gift.everybody), glow: lightFor(n.gift.light),
    } : undefined,
    badges: badges.length ? badges.map((b) => ({ name: b.name, picture: b.picture, line: b.line })) : undefined,
    level: l ? {
      from: l.from, level: l.to, face, frameBefore: lookOf(l.from).frame, frame: lookOf(l.to).frame, frameName: newLook(l.from, l.to)?.frameName,
      line: `${count(l.points)} points. Everyone sees your new level.`,
      after: l.to < TOP_LEVEL ? `Level ${l.to + 1} is at ${count(LEVEL_POINTS[l.to])} points` : "That's the highest level there is.",
      get glow() { return glow(); },
    } : undefined,
    shards: shards ? { ...shards, chest: chestOfSize(n.size).id } : undefined,
  };
}

interface Props { news: RewardNews; level: number; me: Me | null; onClose: () => void; onSeeBadges: () => void }

/** Fills the screen for a badge, a new level or a gift. Always dark, on both themes, like the
 *  loading screen. */
export function RewardScreen(p: Props) {
  useBackCloses(true, p.onClose);
  const { news } = p, badges = badgesOf(news.badges);
  const title = news.gift ? "Thank you for your gift" : [badges.length > 1 ? `${badges.length} new badges` : badges[0] && `New badge: ${badges[0].name}`, news.level && `Level ${news.level.to}`].filter(Boolean).join(". ");
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) p.onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} className="fixed inset-0 z-[105] outline-none animate-in fade-in duration-300">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Stage {...p} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Its own component, so that it's really on the page when it starts: the one above is there earlier. */
function Stage({ news, level, me, onClose, onSeeBadges }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  // React draws the player's picture in here, wherever the screen puts it.
  const [face] = useState(() => { const s = document.createElement("span"); s.className = "rw-me"; return s; });
  const light = useLight(me?.username), glow = useRef(0), end = useRef(onClose), see = useRef(onSeeBadges);
  glow.current = light; end.current = onClose; see.current = onSeeBadges;

  useEffect(() => {
    const run = playRun(stage.current!, runOf(news, level, () => face, () => glow.current), rewardHow(), () => end.current());
    seen();
    if (news.badges.length) {
      const link = document.createElement("button");
      link.type = "button"; link.textContent = "See all badges"; link.onclick = () => see.current();
      run.foot.append(link);
    }
    return run.drop;
  }, [news, level, face]);
  useEffect(() => { if (!news.gift) stage.current?.querySelectorAll<HTMLElement>(".rw-halo").forEach((h) => { h.dataset.step = String(light); }); }, [light, news.gift]);

  return <>
    <div ref={stage} />
    {createPortal(me?.avatar_url ? <img src={me.avatar_url} alt="" className="h-full w-full object-cover" /> : <AvatarFace avatar={me?.avatar} name={me?.name} />, face)}
  </>;
}
