import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/shell/AppShell";
import { EmptyState } from "@/components/ui/empty-state";
import { MessageEmailChoice } from "@/components/MessageEmailChoice";
import { Avatar } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { listDmThreads } from "@/lib/social.functions";
import { supabase } from "@/integrations/supabase/client";
import { NewMessageDialog } from "@/components/social/NewMessageDialog";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({ meta: [{ title: "Messages · Prism Chess" }] }),
  component: MessagesLayout,
});

function MessagesLayout() {
  const fetchThreads = useServerFn(listDmThreads);
  type Thread = Awaited<ReturnType<typeof listDmThreads>>[number];
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try { setThreads(await fetchThreads()); } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  // Subscribe to thread updates
  useEffect(() => {
    const ch = supabase
      .channel("dm_threads_list")
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_threads" }, () => refresh())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "dm_messages" }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const { threadId } = useParams({ strict: false }) as { threadId?: string };
  const open = threads.find((t) => t.id === threadId);
  const name = open ? (open.other.display_name ?? open.other.username) : "Messages";

  return (
    <AppShell title={threadId ? name : "Messages"} back={threadId ? "/messages" : "/more"} width="wide" className="px-0 pb-14 pt-0 sm:px-0 lg:pb-0">
      <div className="grid grid-cols-[minmax(0,1fr)] md:h-[calc(100dvh-7rem)] md:grid-cols-[18rem_minmax(0,1fr)]">
        {/* A phone shows the list or one conversation, never both. */}
        <aside className={`md:block md:overflow-y-auto md:border-r ${threadId ? "hidden" : ""}`}>
          <div className="flex items-center justify-between gap-2 border-b p-3">
            <h2 className="title-section">Conversations</h2>
            <NewMessageDialog onOpened={() => void refresh()} />
          </div>
          {loading ? (
            <p role="status" className="p-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : threads.length === 0 ? (
            <EmptyState art="messages" title="No messages yet" line="Write to a friend, or to someone you've played.">
              <Button asChild variant="outline"><Link to="/friends">Your friends</Link></Button>
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {threads.map((t) => (
                <li key={t.id}>
                  <Link
                    to="/messages/$threadId"
                    params={{ threadId: t.id }}
                    activeProps={{ className: "bg-accent" }}
                    className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-accent/50"
                  >
                    <Avatar author={{ ...t.other, name: t.other.display_name ?? t.other.username }} className="h-10 w-10 text-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.other.display_name ?? t.other.username}</span>
                      <span className={`block truncate text-sm ${t.unread ? "text-foreground" : "text-muted-foreground"}`}>{t.last?.body ?? "No messages yet"}</span>
                    </span>
                    {t.unread > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                        {t.unread}<span className="sr-only"> unread</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
              <li><MessageEmailChoice className="px-3 py-4" /></li>
            </ul>
          )}
        </aside>
        <section className={`min-h-0 md:block ${threadId ? "" : "hidden"}`}>
          <Outlet />
        </section>
      </div>
    </AppShell>
  );
}
