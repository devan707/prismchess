import { endArtPass } from "@/lib/art.functions";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAccountName } from "@/hooks/useAccountName";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LogIn, User as UserIcon, LogOut, MessagesSquare, Users, Mail, LifeBuoy } from "@/components/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cancelMyOpenChallenges } from "@/lib/push.functions";
import { NotificationsToggle } from "@/components/NotificationsToggle";

export function UserMenu() {
  const name = useAccountName();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cancelOpenFn = useServerFn(cancelMyOpenChallenges);


  if (!name) {
    return (
      <Link to="/auth">
        <Button size="sm" variant="outline" className="gap-2">
          <LogIn className="h-4 w-4" /> Sign in
        </Button>
      </Link>
    );
  }

  const signOut = async () => {
    // Drop any open (unjoined) challenges this user hosts so the lobby
    // doesn't show stale invites the host can no longer accept on.
    try {
      await cancelOpenFn({});
    } catch {
      /* non-fatal */
    }
    await qc.cancelQueries();
    qc.clear();
    await endArtPass().catch(() => {});
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <UserIcon className="h-4 w-4" />
          <span className="hidden sm:inline max-w-[10ch] truncate">{name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[100]">
        <DropdownMenuLabel className="truncate max-w-[16rem]">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
          <UserIcon className="h-4 w-4 mr-2" /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/friends" })}>
          <Users className="h-4 w-4 mr-2" /> Friends
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/messages" })}>
          <Mail className="h-4 w-4 mr-2" /> Messages
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/forum" })}>
          <MessagesSquare className="h-4 w-4 mr-2" /> Community
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/help" })}>
          <LifeBuoy className="h-4 w-4 mr-2" /> Help &amp; support
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <NotificationsToggle variant="menuitem" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOut className="h-4 w-4 mr-2" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
