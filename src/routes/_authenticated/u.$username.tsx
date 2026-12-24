import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Home, Pencil, UserPlus, UserCheck, UserX, MessageCircle, Shield } from "lucide-react";
import {
  getFriendshipWith, sendFriendRequest, respondFriendRequest, removeFriend,
  blockUser, openOrCreateDmThread,
} from "@/lib/social.functions";
import { getPlayerPage, type PlayerPage } from "@/lib/player-page.functions";
import { FavoritesDialog } from "@/components/profile/FavoritesDialog";
import { PlayerShowcase } from "@/components/profile/PlayerShowcase";
import { ReportDialog } from "@/components/social/ReportDialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/u/$username")({
  head: () => ({ meta: [{ title: "Player — Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: UserProfilePage,
});

function UserProfilePage() {
  const { username } = Route.useParams();
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getPlayerPage);
  const fetchFriendship = useServerFn(getFriendshipWith);
  const reqFriend = useServerFn(sendFriendRequest);
  const respond = useServerFn(respondFriendRequest);
  const unfriend = useServerFn(removeFriend);
  const block = useServerFn(blockUser);
  const openDm = useServerFn(openOrCreateDmThread);

  const [data, setData] = useState<PlayerPage | null>(null);
  const [picking, setPicking] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);
  const [friendship, setFriendship] = useState<{ id: string; status: string; requested_by: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    const { data: u } = await supabase.auth.getUser();
    setMeId(u.user?.id ?? null);
    const p = (await fetchProfile({ data: { username } })) as unknown as PlayerPage | null;
    setData(p);
    if (p && u.user && p.profile.id !== u.user.id) {
      const f = await fetchFriendship({ data: { otherId: p.profile.id } });
      setFriendship(f ?? null);
    }
    setLoading(false);
  };
  useEffect(() => { refresh(); }, [username]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Player not found.</div>;

  const { profile } = data;
  const shownName = profile.has_chosen_name ? (profile.display_name ?? profile.username) : "New player";
  const isSelf = meId === profile.id;

  const friendAction = async () => {
    try {
      if (!friendship) await reqFriend({ data: { targetId: profile.id } });
      else if (friendship.status === "accepted") await unfriend({ data: { otherId: profile.id } });
      else if (friendship.requested_by === meId) await respond({ data: { friendshipId: friendship.id, accept: false } });
      else await respond({ data: { friendshipId: friendship.id, accept: true } });
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const messageAction = async () => {
    try {
      const { threadId } = await openDm({ data: { otherId: profile.id } });
      navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch (e) { toast.error(e instanceof Error ? e.message : "You can only DM friends or your current opponent."); }
  };

  const blockAction = async () => {
    if (!confirm(`Block ${shownName}?`)) return;
    try { await block({ data: { targetId: profile.id } }); toast.success("Blocked"); await refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  let friendLabel = "Add friend"; let FriendIcon = UserPlus;
  if (friendship?.status === "accepted") { friendLabel = "Friends"; FriendIcon = UserCheck; }
  else if (friendship && friendship.requested_by === meId) { friendLabel = "Cancel request"; FriendIcon = UserX; }
  else if (friendship) { friendLabel = "Accept request"; FriendIcon = UserCheck; }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between border-b">
        <Link to="/"><Button variant="ghost" size="icon"><Home className="h-4 w-4" /></Button></Link>
        <h1 className="font-display text-lg font-semibold truncate">{shownName}</h1>
        <div className="w-10" />
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-muted flex items-center justify-center text-2xl">
            {profile.avatar_url
              ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              : (profile.avatar ?? shownName[0]?.toUpperCase())}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl font-semibold truncate">{shownName}</div>
            <div className="text-xs text-muted-foreground">
              {profile.has_chosen_name ? `@${profile.username} · ` : ""}Joined {joinedText(profile.joined)}
            </div>
          </div>
        </div>

        {isSelf && (
          <Button asChild size="sm" variant="outline">
            <Link to="/profile"><Pencil className="h-3 w-3 mr-1" /> Edit profile</Link>
          </Button>
        )}

        {!isSelf && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={friendAction}><FriendIcon className="h-3 w-3 mr-1" /> {friendLabel}</Button>
            <Button size="sm" variant="outline" onClick={messageAction}><MessageCircle className="h-3 w-3 mr-1" /> Message</Button>
            <Button size="sm" variant="ghost" onClick={blockAction}><Shield className="h-3 w-3 mr-1" /> Block</Button>
            <ReportDialog targetType="user" targetId={profile.id} />
          </div>
        )}

        <PlayerShowcase page={data} isSelf={isSelf} onPickFavorites={() => setPicking(true)} />
      </main>
      {picking && (
        <FavoritesDialog
          current={data.favorites}
          onClose={() => setPicking(false)}
          onSaved={() => { setPicking(false); void refresh(); }}
        />
      )}
    </div>
  );
}

/** "2026-12" as "December 2026". */
function joinedText(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
