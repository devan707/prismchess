import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Avatar } from "@/components/forum/parts";
import { Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { listFriends, openOrCreateDmThread } from "@/lib/social.functions";
import { messageFriends } from "@/lib/message-friends";

type Friend = Awaited<ReturnType<typeof listFriends>>[number];
type Player = Friend["other"];

const nameOf = (player: Player) => player.display_name ?? player.username;

/** Start a conversation without first hunting through Friends for the person's row. */
export function NewMessageDialog({ onOpened }: { onOpened: () => void }) {
  const navigate = useNavigate();
  const fetchFriends = useServerFn(listFriends);
  const openDm = useServerFn(openOrCreateDmThread);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Friend[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try { setRows(await fetchFriends()); }
    catch { setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (open) void load(); }, [open]);

  const message = async (otherId: string) => {
    if (busyId) return;
    setBusyId(otherId);
    try {
      const { threadId } = await openDm({ data: { otherId } });
      setOpen(false);
      setQuery("");
      onOpened();
      await navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't open the conversation");
    } finally { setBusyId(null); }
  };

  const friends = messageFriends(rows, "");
  const visible = messageFriends(rows, query);

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) { setLoading(true); setFailed(false); } else setQuery(""); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="shrink-0"><Plus /> New message</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[70dvh] flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>Choose a friend to start or reopen a conversation.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading your friends…</p>
        ) : failed ? (
          <div role="alert" className="space-y-3 py-4 text-center text-sm">
            <p>Couldn't load your friends.</p>
            <Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>
          </div>
        ) : friends.length === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-center text-sm">
            <p className="font-medium">No friends yet</p>
            <p className="mt-1 text-muted-foreground">Add a friend from their player page, then message them here.</p>
            <Button asChild variant="outline" className="mt-3"><Link to="/forum" onClick={() => setOpen(false)}>Meet players in the forum</Link></Button>
          </div>
        ) : (
          <>
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search friends" placeholder="Search friends" className="shrink-0" />
            {visible.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No friends match your search.</p>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto rounded-md border">
                {visible.map((row) => {
                  const player = row.other;
                  return (
                    <li key={player.id} className="border-b last:border-b-0">
                      <button
                        type="button"
                        className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                        disabled={busyId !== null}
                        onClick={() => void message(player.id)}
                        aria-label={`Message ${nameOf(player)}`}
                      >
                        <Avatar author={{ ...player, name: nameOf(player) }} className="h-10 w-10 text-lg" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{nameOf(player)}</span>
                          <span className="block truncate text-xs text-muted-foreground">@{player.username}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
