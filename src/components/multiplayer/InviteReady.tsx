import { useNavigate } from "@tanstack/react-router";
import { InviteLinkBox } from "@/components/multiplayer/InviteLinkBox";
import { FRIEND_LINE } from "@/lib/shards";
import { Button } from "@/components/ui/button";

export interface CreatedGame {
  id: string;
  url: string;
  name: string;
  public: boolean;
  guest: boolean;
}

/** What to show once a game with a link exists. */
export function InviteReady({ created, onLeave }: { created: CreatedGame; onLeave?: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="space-y-3">
      <InviteLinkBox url={created.url} gameName={created.name} />
      <Button
        className="w-full h-11"
        variant="outline"
        onClick={() => { onLeave?.(); navigate({ to: "/multiplayer/$matchId", params: { matchId: created.id } }); }}
      >
        Go to the board
      </Button>
      <p className="text-xs text-muted-foreground">
        {created.public ? "You can send a friend the link too." : "The link works for 7 days, for one friend."}
        {created.guest ? "" : ` ${FRIEND_LINE}`}
        {created.guest ? " You're playing as a guest, so come back on this device and browser." : ""}
      </p>
    </div>
  );
}
