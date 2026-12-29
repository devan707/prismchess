import { endArtPass } from "@/lib/art.functions";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Feedback } from "@/components/support/Feedback";
import { useAccountName } from "@/hooks/useAccountName";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { User as UserIcon, LogOut, MessagesSquare, Users, Mail, LifeBuoy, MessageSquarePlus } from "@/components/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cancelMyOpenChallenges } from "@/lib/push.functions";
import { NotificationsToggle } from "@/components/NotificationsToggle";

export function UserMenu() {
  const name = useAccountName();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cancelOpenFn = useServerFn(cancelMyOpenChallenges);
  const [telling, setTelling] = useState(false);


  if (!name) {
    return (
      <Button asChild size="sm" variant="outline" className="h-11">
        <Link to="/auth">Sign in</Link>
      </Button>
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
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" aria-label="Your account" className="w-11 px-0 sm:w-auto sm:px-3">
          <UserIcon />
          <span className="hidden sm:inline max-w-[10ch] truncate">{name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[100]">
        <DropdownMenuLabel className="truncate max-w-[16rem]">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
          <UserIcon /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/friends" })}>
          <Users /> Friends
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/messages" })}>
          <Mail /> Messages
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/forum" })}>
          <MessagesSquare /> Forum
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTelling(true)}>
          <MessageSquarePlus /> Give feedback
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/help" })}>
          <LifeBuoy /> Help &amp; support
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <NotificationsToggle variant="menuitem" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Feedback open={telling} onClose={() => setTelling(false)} />
    </>
  );
}
