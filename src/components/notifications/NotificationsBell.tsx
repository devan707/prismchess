import { spotOf } from "@/lib/come-back";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { NOTICES_CHANGED } from "@/lib/match-notices";
import {
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  type Notification,
} from "@/lib/notifications.functions";

/** The last number shown. The bell is drawn again on each page, and moving
 *  between pages isn't news. */
let lastUnread = 0;

/**
 * Topbar bell that opens an inbox popover. Polls every 60s while mounted so
 * "next time the user opens the app" notifications surface quickly without a
 * full realtime subscription.
 */
export function NotificationsBell() {
  const router = useRouter();
  const fetchList = useServerFn(listMyNotifications);
  const markOne = useServerFn(markNotificationRead);
  const markAll = useServerFn(markAllNotificationsRead);

  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [pops, setPops] = useState(0);
  const motion = useAnimations();

  // One short pulse when the number goes up.
  const show = useCallback((n: number) => {
    if (n > lastUnread) setPops((p) => p + 1);
    lastUnread = n;
    setUnread(n);
  }, []);

  const load = useCallback(async () => {
    try {
      // Skip when signed-out so the protected server fn doesn't 401.
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setItems([]); show(0); return; }
      const res = await fetchList({});
      setItems(res.items);
      show(res.unread);
    } catch {
      // ignore — bell is a passive surface
    }
  }, [fetchList, show]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { void load(); }, 60_000);
    const now = () => void load();
    window.addEventListener(NOTICES_CHANGED, now);
    return () => { clearInterval(t); window.removeEventListener(NOTICES_CHANGED, now); };
  }, [load]);

  // Refresh when opened to catch immediate updates.
  useEffect(() => { if (open) void load(); }, [open, load]);

  const onItemClick = async (n: Notification) => {
    if (!n.read_at) {
      setItems((prev) => prev.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x));
      show(Math.max(unread - 1, 0));
      try { await markOne({ data: { id: n.id } }); } catch { /* noop */ }
    }
    setOpen(false);
  };

  const onMarkAll = async () => {
    setItems((prev) => prev.map((x) => x.read_at ? x : { ...x, read_at: new Date().toISOString() }));
    show(0);
    try { await markAll({}); } catch { /* noop */ }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"}
          className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md hover:bg-accent text-foreground/80 hover:text-foreground"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span
              key={pops}
              className={`absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white ring-2 ring-background ${pops && motion ? "bell-pop" : ""}`}
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <Button size="sm" variant="ghost" onClick={onMarkAll} >
              <Check className="h-3 w-3 mr-1" /> Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="max-h-96">
          {items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No notifications yet.
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => {
                const inner = (
                  <div className={`flex gap-2 px-3 py-2.5 ${!n.read_at ? "bg-primary/5" : ""}`}>
                    {!n.read_at && (
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" aria-hidden />
                    )}
                    <div className={`flex-1 min-w-0 ${!n.read_at ? "" : "pl-3"}`}>
                      <p className="text-sm font-medium leading-snug">{n.title}</p>
                      {n.body && (
                        <p
                          className={`text-xs text-muted-foreground mt-0.5 ${
                            n.kind === "ability_reply" || n.kind === "support_reply" || n.kind === "art_reviewed" ? "whitespace-pre-wrap" : "line-clamp-2"
                          }`}
                        >
                          {n.body}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void onItemClick(n);
                        if (!n.link) return;
                        const [to, spot] = n.link.split("#");
                        router.navigate({ to: to as never, hash: spot ?? spotOf(n.kind) });
                      }}
                      className="block w-full text-left hover:bg-accent/50 transition-colors"
                    >
                      {inner}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
