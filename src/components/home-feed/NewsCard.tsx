import { useState } from "react";
import { AnnouncementModal } from "@/components/announcements/AnnouncementModal";
import { Megaphone, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { NewsItem } from "@/lib/announcements.functions";
import { when } from "@/lib/when";

const SEEN_KEY = "pc:newsSeen";
/** The newest news they opened or closed, the same as on a newcomer's Home. */
export const newsSeen = (): string | null => { try { return localStorage.getItem(SEEN_KEY); } catch { return null; } };
const markSeen = (id: string) => { try { localStorage.setItem(SEEN_KEY, id); } catch { /* private mode */ } };

/** News in the feed. The newest can be closed, and is gone once it's been read. */
export function NewsCard({ news, newest, onDone }: { news: NewsItem; newest: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const done = () => { if (newest) { markSeen(news.id); onDone(); } };
  const start = news.body.replaceAll("**", "").replace(/^\s*[-*] +/gm, "").replace(/\s+/g, " ").trim();
  return (
    <article className="prism-panel rounded-xl border p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><Megaphone className="h-4 w-4 text-foreground/80" aria-hidden /><span><span className="font-medium text-foreground">{newest ? "What's new" : "In case you missed it"}</span> · {when(news.published_at)}</span></p>
        {newest && <button type="button" data-quiet onClick={done} aria-label="Close the news" className="-mr-3 -mt-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
      </div>
      <h3 className="title-card mt-1 break-words text-base">{news.title}</h3>
      <p className="mt-1 line-clamp-3 break-words text-sm text-foreground/85">{start}</p>
      <Button variant="outline" className="mt-3 min-h-11 w-full" onClick={() => setOpen(true)}>Read it</Button>
      <AnnouncementModal announcement={news} open={open} onDismiss={() => { setOpen(false); done(); }} />
    </article>
  );
}
