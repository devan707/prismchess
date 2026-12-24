import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Megaphone } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { getLatestUpdate } from "@/lib/announcements.functions";
import { AnnouncementModal, type AnnouncementForModal } from "./AnnouncementModal";

/** The newest update on the home page, for everyone. Opens the whole post. */
export function WhatsNewCard() {
  const fetchLatest = useServerFn(getLatestUpdate);
  const [post, setPost] = useState<AnnouncementForModal | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchLatest({}).then((r) => { if (alive) setPost(r as AnnouncementForModal | null); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!post) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block w-full cursor-pointer text-left">
        <Card className="p-4 flex items-center gap-3 transition hover:border-foreground/40">
          <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Megaphone className="h-5 w-5" aria-hidden />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-muted-foreground">What's new</div>
            <div className="title-card truncate">{post.title}</div>
          </div>
          <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />
        </Card>
      </button>
      <AnnouncementModal announcement={post} open={open} onDismiss={() => setOpen(false)} />
    </>
  );
}
