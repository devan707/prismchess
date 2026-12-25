import { useNavigate } from "@tanstack/react-router";
import { Copy, ExternalLink, MoreHorizontal, Pencil, Share2, Trash2, UserPlus } from "@/components/icons";
import { useInvite } from "@/components/multiplayer/InviteButton";
import { useShare } from "@/components/social/ShareGameButton";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Design } from "@/game/types";

interface Props {
  name: string;
  /** Its page, such as /g/my-game. */
  page?: string;
  onEdit?: () => void;
  /** Copies it as a new one. */
  onDuplicate?: () => void;
  /** Sending it to a friend as a game to play. */
  invite?: Design | (() => Promise<Design | null>);
  /** Whether its page can be shared. */
  share?: boolean;
  onDelete?: () => void;
}

/** Everything a player can do with one of their own games or pieces, by name. */
export function RowMenu({ name, page, onEdit, onDuplicate, invite, share, onDelete }: Props) {
  const navigate = useNavigate();
  const inviting = useInvite(name, invite ?? (() => Promise.resolve(null)));
  const sharing = useShare({ path: page, name });
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`More for ${name}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {page && <DropdownMenuItem onSelect={() => void navigate({ to: page as never })}><ExternalLink /> Open its page</DropdownMenuItem>}
          {onEdit && <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>}
          {onDuplicate && <DropdownMenuItem onSelect={onDuplicate}><Copy /> Make a copy</DropdownMenuItem>}
          {invite && <DropdownMenuItem onSelect={() => void inviting.invite()}><UserPlus /> Invite a friend</DropdownMenuItem>}
          {share && page && <DropdownMenuItem onSelect={sharing.share}><Share2 /> Share</DropdownMenuItem>}
          {onDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive"><Trash2 /> Delete</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {inviting.box}
      {share && sharing.box}
    </>
  );
}
