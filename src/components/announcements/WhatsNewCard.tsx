import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Megaphone, X } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { getLatestUpdate } from "@/lib/announcements.functions";
import { AnnouncementModal, type AnnouncementForModal } from "./AnnouncementModal";

const SEEN_KEY = "pc:newsSeen";

/** The newest update, above the feed for a newcomer. Everyone else finds it in the feed. Opens the whole post, and
 *  stays until it's been opened or closed. The post itself stays in the forum. */
export function WhatsNewCard() {
  const fetchLatest = useServerFn(getLatestUpdate);
  const [post, setPost] = useState<AnnouncementForModal | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchLatest({}).then((r) => {
      const latest = r as AnnouncementForModal | null;
      let seen: string | null = null;
      try { seen = localStorage.getItem(SEEN_KEY); } catch { /* private mode */ }
      if (alive && latest?.id !== seen) setPost(latest);
    }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!post) return null;
  const seen = () => {
    try { localStorage.setItem(SEEN_KEY, post.id); } catch { /* private mode */ }
    setPost(null);
  };
  return (
    <>
      <Card className="flex items-center transition hover:border-foreground/40">
        <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-4 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Megaphone className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-muted-foreground">What's new</span>
            <span className="title-card line-clamp-2">{post.title}</span>
          </span>
        </button>
        <button type="button" onClick={seen} aria-label="Close the news" className="mr-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </Card>
      <AnnouncementModal announcement={post} open={open} onDismiss={() => { setOpen(false); seen(); }} />
    </>
  );
}
