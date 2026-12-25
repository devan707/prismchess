import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { closedUntil, closeUntil, toComeBackFor, wantsAnswer } from "@/lib/come-back";
import { listMyNotifications, markNotificationRead, type Notification } from "@/lib/notifications.functions";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";

/** Someone played, liked or answered. One card on Home that takes the player there. */
export function ComeBack({ player }: { player: boolean | null }) {
  const [notice, setNotice] = useState<Notification | null | undefined>();

  useEffect(() => {
    if (!player) return;
    let alive = true;
    listMyNotifications()
      .then((r) => { if (alive) setNotice(toComeBackFor(r.items, closedUntil())); })
      .catch(() => { if (alive) setNotice(null); });
    return () => { alive = false; };
  }, [player]);

  const show = usePromptTurn("comeback", player === false ? false : notice === undefined ? null : !!notice);
  if (!show || !notice) return null;

  const seen = () => void markNotificationRead({ data: { id: notice.id } }).catch(() => {});
  const close = () => {
    seen();
    closeUntil(new Date().toISOString());
    promptClosed("comeback");
    setNotice(null);
  };
  const answer = wantsAnswer(notice.kind);
  return (
    <section aria-label={notice.title} className="prism-panel flex items-center gap-2 rounded-xl border py-3 pl-4 pr-1 animate-in fade-in duration-300 motion-reduce:animate-none">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium">{notice.title}</p>
        {notice.body && <p className="truncate text-xs text-muted-foreground">{notice.body}</p>}
      </div>
      <Button asChild size="sm" variant="secondary" className="min-h-11" onClick={seen}>
        <Link to={notice.link as never} hash={notice.kind === "game_comment" ? "comments" : notice.kind === "forum_reply" ? "replies" : undefined}>
          {answer ? "Answer" : "See it"}
        </Link>
      </Button>
      <button type="button" aria-label="Close" onClick={close} className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground">
        <X className="h-4 w-4" />
      </button>
    </section>
  );
}
