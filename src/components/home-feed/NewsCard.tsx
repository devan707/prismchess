import { useState } from "react";
import { AnnouncementModal } from "@/components/announcements/AnnouncementModal";
import { Megaphone, X } from "@/components/icons";
import { PostVideoPlayer } from "@/components/community/PostMedia";
import { Button } from "@/components/ui/button";
import type { NewsItem } from "@/lib/announcements.functions";
import { videoIn } from "@/lib/post-media";
import { readPictures } from "@/lib/updates";
import { when } from "@/lib/when";
import { LooksStripLater } from "@/components/looks/LooksStripLater";
import { looksIn } from "@/looks/strip";

const SEEN_KEY = "pc:newsSeen";
/** The newest news they opened or closed, the same as on a newcomer's Home. */
export const newsSeen = (): string | null => { try { return localStorage.getItem(SEEN_KEY); } catch { return null; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN_KEY, id); } catch { /* private mode */ } };

/** News in the feed. The newest can be closed, and is gone once it's been read. */
export function NewsCard({ news, newest, onDone }: { news: NewsItem; newest: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const done = () => { if (newest) { markSeen(news.id); onDone(); } };
  const { groups, words: said } = looksIn(news.body), { video, words } = videoIn(said);
  const start = words.replaceAll("**", "").replace(/^\s*[-*] +/gm, "").replace(/\s+/g, " ").trim();
  const picture = readPictures(news.pictures)[0];
  return (
    <article className="prism-panel rounded-xl border p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><Megaphone className="h-4 w-4 text-foreground/80" aria-hidden /><span><span className="font-medium text-foreground">{newest ? "What's new" : "In case you missed it"}</span> · {when(news.published_at)}</span></p>
        {newest && <button type="button" data-quiet onClick={done} aria-label="Close the news" className="-mr-3 -mt-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
      </div>
      <h3 className="title-card mt-1 break-words text-base">{news.title}</h3>
      {start && <p className="mt-1 line-clamp-3 break-words text-sm text-foreground/85">{start}</p>}
      {groups.length > 0 ? <div className="mt-3"><LooksStripLater groups={groups} /></div> : picture ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Read ${news.title}`} className="mt-3 block w-full overflow-hidden rounded-lg border bg-muted">
          <img src={picture.src} alt={picture.alt} loading="lazy" width={1200} height={675} className="aspect-video w-full object-cover" />
        </button>
      ) : video ? <div className="mt-3"><PostVideoPlayer video={video} /></div> : null}
      <Button variant="outline" className="mt-3 min-h-11 w-full" onClick={() => setOpen(true)}>Read it</Button>
      <AnnouncementModal announcement={news} open={open} onDismiss={() => { setOpen(false); done(); }} />
    </article>
  );
}
