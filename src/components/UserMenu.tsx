import { Link, useNavigate } from "@tanstack/react-router";
import { useAccount } from "@/hooks/useAccountName";
import { Avatar } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LogOut, Users, Mail } from "@/components/icons";
import { useSignOut } from "@/hooks/useSignOut";
import { NotificationsToggle } from "@/components/NotificationsToggle";

export function UserMenu() {
  const account = useAccount();
  const navigate = useNavigate();
  const signOut = useSignOut();

  if (!account) {
    return (
      <Button asChild size="sm" variant="outline" className="h-11">
        <Link to="/auth">Sign in</Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label="Your account" className="mr-1 h-11 min-w-11 rounded-full px-0 sm:mr-0 sm:rounded-md sm:px-2">
          <Avatar author={account} loaded={account.loaded} className="h-9 w-9 text-sm" />
          <span className="hidden sm:inline max-w-[10ch] truncate">{account.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[100] min-w-56 max-w-[calc(100vw-2rem)]">
        <DropdownMenuItem onClick={() => navigate({ to: "/profile" })} className="gap-3 py-2">
          <Avatar author={account} loaded={account.loaded} className="h-10 w-10 text-sm" />
          <div className="min-w-0 max-w-[16rem]">
            <div className="truncate font-semibold">{account.name}</div>
            <div className="text-xs text-muted-foreground">View profile</div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/friends" })}>
          <Users /> Friends
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate({ to: "/messages" })}>
          <Mail /> Messages
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <NotificationsToggle variant="menuitem" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
