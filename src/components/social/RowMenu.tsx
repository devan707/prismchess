import { useNavigate } from "@tanstack/react-router";
import { Copy, ExternalLink, MoreHorizontal, Pencil, SameDevice, Share2, Trash2, UserPlus } from "@/components/icons";
import { useInvite } from "@/components/multiplayer/InviteButton";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Design } from "@/game/types";
import type { Post } from "@/lib/post";
import { openShare } from "@/lib/social-store";

interface Props {
  name: string;
  /** Its page, such as /g/my-game. */
  page?: string;
  onEdit?: () => void;
  /** Opens what's saved on this device, which can differ from what's shared. */
  onEditSaved?: () => void;
  /** Copies it as a new one. */
  onDuplicate?: () => void;
  /** Sending it to a friend as a game to play. */
  invite?: Design | (() => Promise<Design | null>);
  /** What to share, when its page can be. */
  share?: Post | false;
  onDelete?: () => void;
}

/** Everything a player can do with one of their own games or pieces, by name. */
export function RowMenu({ name, page, onEdit, onEditSaved, onDuplicate, invite, share, onDelete }: Props) {
  const navigate = useNavigate();
  const inviting = useInvite(name, invite ?? (() => Promise.resolve(null)));
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`More for ${name}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {page && <DropdownMenuItem onSelect={() => void navigate({ to: page as never })}><ExternalLink /> Open its page</DropdownMenuItem>}
          {onEdit && <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>}
          {onEditSaved && <DropdownMenuItem onSelect={onEditSaved}><SameDevice /> Edit the copy on this device</DropdownMenuItem>}
          {onDuplicate && <DropdownMenuItem onSelect={onDuplicate}><Copy /> Make a copy</DropdownMenuItem>}
          {invite && <DropdownMenuItem onSelect={() => void inviting.invite()}><UserPlus /> Invite a friend</DropdownMenuItem>}
          {share && page && <DropdownMenuItem onSelect={() => openShare({ name, path: page, post: share })}><Share2 /> Share</DropdownMenuItem>}
          {onDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive"><Trash2 /> Delete</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {inviting.box}
    </>
  );
}
