import { LevelTag } from "@/components/levels/LevelTag";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { ask } from "@/components/ui/ask";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MessageCircle, UserX, X } from "@/components/icons";
import {
  listFriends, respondFriendRequest, removeFriend,
  listBlocks, unblockUser, openOrCreateDmThread,
} from "@/lib/social.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/friends")({
  head: () => ({ meta: [{ title: "Friends · Prism Chess" }] }),
  component: FriendsPage,
});

function FriendsPage() {
  const navigate = useNavigate();
  const fetchFriends = useServerFn(listFriends);
  const fetchBlocks = useServerFn(listBlocks);
  const respond = useServerFn(respondFriendRequest);
  const remove = useServerFn(removeFriend);
  const unblock = useServerFn(unblockUser);
  const openDm = useServerFn(openOrCreateDmThread);

  type Friend = Awaited<ReturnType<typeof listFriends>>[number];
  type Block = Awaited<ReturnType<typeof listBlocks>>[number];
  const [rows, setRows] = useState<Friend[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);

  const [failed, setFailed] = useState(false);

  const refresh = async () => {
    try {
      const [f, b] = await Promise.all([fetchFriends(), fetchBlocks()]);
      setRows(f); setBlocks(b);
      setFailed(false);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  const incoming = rows.filter((r) => r.incoming);
  const outgoing = rows.filter((r) => r.outgoing);
  const accepted = rows.filter((r) => r.status === "accepted");

  const handleRespond = async (id: string, accept: boolean) => {
    try { await respond({ data: { friendshipId: id, accept } }); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const handleRemove = async (otherId: string, name: string) => {
    if (!(await ask({ title: `Remove ${name}?`, line: "You can ask to be friends again later.", yes: "Remove", danger: true }))) return;
    try { await remove({ data: { otherId } }); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const handleUnblock = async (otherId: string) => {
    try { await unblock({ data: { targetId: otherId } }); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const handleMessage = async (otherId: string) => {
    try {
      const { threadId } = await openDm({ data: { otherId } });
      navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  return (
    <AppShell title="Friends" back="/more">
      {loading ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : failed ? (
        <EmptyState art="offline" title="Couldn't load your friends" line="Check your connection, then try again.">
          <Button onClick={() => void refresh()}>Try again</Button>
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {incoming.length > 0 && (
            <People title="Want to be friends">
              {incoming.map((r) => (
                <Row key={r.id} user={r.other}>
                  <Button onClick={() => handleRespond(r.id, true)}>Accept</Button>
                  <Button size="icon" variant="ghost" aria-label={`No thanks to ${r.other.username}`} onClick={() => handleRespond(r.id, false)}><X /></Button>
                </Row>
              ))}
            </People>
          )}

          {accepted.length === 0 ? (
            <EmptyState art="friends" title="No friends yet" line="Open a player's page and tap Add friend. You'll find players in online games and the forum.">
              <Button asChild variant="outline"><Link to="/multiplayer">Online games</Link></Button>
              <Button asChild variant="outline"><Link to="/forum">Forum</Link></Button>
            </EmptyState>
          ) : (
            <People title="Your friends">
              {accepted.map((r) => (
                <Row key={r.id} user={r.other}>
                  <Button variant="outline" onClick={() => handleMessage(r.other.id)}><MessageCircle /> Message</Button>
                  <Button size="icon" variant="ghost" aria-label={`Remove ${r.other.username}`} onClick={() => handleRemove(r.other.id, r.other.display_name ?? r.other.username)}><UserX /></Button>
                </Row>
              ))}
            </People>
          )}

          {outgoing.length > 0 && (
            <People title="Waiting for an answer">
              {outgoing.map((r) => (
                <Row key={r.id} user={r.other}>
                  <Button variant="ghost" onClick={() => handleRespond(r.id, false)}>Cancel</Button>
                </Row>
              ))}
            </People>
          )}

          {blocks.length > 0 && (
            <People title="Blocked">
              {blocks.map((b) => (
                <Row key={b.id} user={b}>
                  <Button variant="ghost" onClick={() => handleUnblock(b.id)}>Unblock</Button>
                </Row>
              ))}
            </People>
          )}
        </div>
      )}
    </AppShell>
  );
}

function People({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="title-section">{title}</h2>
      <Card><ul className="divide-y">{children}</ul></Card>
    </section>
  );
}

function Row({ user, children }: { user: Parameters<typeof UserRow>[0]["user"]; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1 p-3">
      <UserRow user={user} />
      {children}
    </li>
  );
}

function UserRow({ user }: { user: { username: string; display_name: string | null; avatar: string | null; level?: number } }) {
  return (
    <Link
      to="/u/$username"
      params={{ username: user.username }}
      className="flex min-w-0 flex-1 items-center gap-3 hover:underline"
    >
      <div className="flex h-10 w-10 shrink-0 rounded-full bg-muted items-center justify-center text-lg">
        <AvatarFace avatar={user.avatar} name={user.username} />
      </div>
      <div className="min-w-0">
        <div className="truncate font-medium">{user.display_name ?? user.username}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <LevelTag level={user.level} />
          <span className="truncate">@{user.username}</span>
        </div>
      </div>
    </Link>
  );
}
