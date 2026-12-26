import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { NameBadges } from "@/components/badges/BadgePicture";
import { LevelTag } from "@/components/levels/LevelTag";
import { Avatar } from "@/components/forum/parts";
import { ChevronRight, Gamepad2, Megaphone, MessageSquare, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listTopics, readTopics, type ForumTopicList } from "@/lib/forum.functions";
import { useForumViewer } from "@/lib/forum-viewer";
import { latestTopics } from "@/lib/home";
import { UPDATES_CATEGORY } from "@/lib/updates";
import { when } from "@/lib/when";
import { Section } from "./Section";

/** What people are talking about, and how to join in. Only real topics: with
 *  few of them it's short, and with none it asks for the first. */
export function Forum() {
  const viewer = useForumViewer();
  const asPlayer = useServerFn(listTopics);
  const asVisitor = useServerFn(readTopics);
  const [topics, setTopics] = useState<ForumTopicList["topics"] | null>(null);

  useEffect(() => {
    if (!viewer) return;
    let alive = true;
    // A player's own list leaves out anyone they blocked.
    (viewer === "player" ? asPlayer : asVisitor)({ data: {} })
      .then((r) => { if (alive) setTopics(latestTopics(r.topics as ForumTopicList["topics"])); })
      .catch(() => { if (alive) setTopics([]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer]);

  return (
    <Section title="Forum" to="/forum" more="All topics">
      <Card className="overflow-hidden">
        <p className="px-4 pt-4 text-sm text-muted-foreground">Ask a question, show a game you made, or talk strategy.</p>
        {topics === null ? (
          <div role="status" aria-label="Loading" className="m-4 h-40 animate-pulse rounded-lg bg-muted/40 motion-reduce:animate-none" />
        ) : (
          topics.length > 0 && (
            <ul className="mt-2 divide-y">
              {topics.map((t) => (
                <li key={t.id}>
                  <Link
                    to="/forum/$topicId"
                    params={{ topicId: t.id }}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <Avatar author={t.author} className="mt-0.5 h-9 w-9 text-base" />
                    <span className="min-w-0 flex-1">
                      <span className="title-card line-clamp-2">{t.title}</span>
                      <span className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{t.preview}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <span className="max-w-40 truncate">{t.author?.name ?? "Former player"}</span>
                          <LevelTag level={t.author?.level} />
                          <NameBadges ids={t.author?.badges} />
                        </span>
                        <span>{when(t.last_activity_at)}</span>
                        {t.shared_design_name && (
                          <span className="inline-flex min-w-0 items-center gap-1"><Gamepad2 className="h-3 w-3" aria-hidden /><span className="truncate">{t.shared_design_name}</span></span>
                        )}
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <MessageSquare className="h-3 w-3" aria-hidden />
                          {t.reply_count === 0 ? "Be the first to reply" : t.reply_count === 1 ? "1 reply" : `${t.reply_count} replies`}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )
        )}
        <div className="flex gap-2 border-t p-3 [&:nth-child(2)]:mt-4">
          <Button asChild variant="secondary" className="flex-1"><Link to="/forum/new"><Plus /> Start a topic</Link></Button>
          <Button asChild variant="outline"><Link to="/forum" search={{ section: UPDATES_CATEGORY }}><Megaphone /> News</Link></Button>
        </div>
      </Card>
    </Section>
  );
}
