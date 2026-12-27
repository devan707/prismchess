import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { errorText } from "@/components/forum/parts";
import { EyeOff, Flag, MoreHorizontal, Pencil, Trash2 } from "@/components/icons";
import { ReportDialog } from "@/components/social/ReportDialog";
import { ask } from "@/components/ui/ask";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { blockUser } from "@/lib/social.functions";

/** Three dots on a post: edit and delete your own, report someone else's or block them. */
export function PostMenu({ kind, id, own, author, name, onEdit, onDelete, onBlocked }: {
  kind: "topic" | "reply";
  id: string;
  own: boolean;
  author: string | null;
  /** Who wrote it. */
  name: string;
  onEdit?: () => void;
  onDelete?: () => void;
  onBlocked: () => void;
}) {
  const block = useServerFn(blockUser);
  const [reporting, setReporting] = useState(false);
  const onBlock = async () => {
    if (!author || !(await ask({ title: `Block ${name}?`, line: "You won't see their forum posts, and they can't message you.", yes: "Block", danger: true }))) return;
    try {
      await block({ data: { targetId: author } });
      toast.success("Blocked");
      onBlocked();
    } catch (e) { toast.error(errorText(e)); }
  };
  if (own && !onEdit && !onDelete) return null;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="act shrink-0" aria-label={own ? `Change your ${kind}` : `More for this ${kind}`}><MoreHorizontal className="h-5 w-5" aria-hidden /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {own ? (
            <>
              {onEdit && <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>}
              {onDelete && <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive"><Trash2 /> Delete</DropdownMenuItem>}
            </>
          ) : (
            <>
              <DropdownMenuItem onSelect={() => setReporting(true)}><Flag /> Report</DropdownMenuItem>
              {author && <DropdownMenuItem onSelect={() => void onBlock()}><EyeOff /> Block this player</DropdownMenuItem>}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {reporting && <ReportDialog targetType={kind === "topic" ? "forum_topic" : "forum_reply"} targetId={id} onClose={() => setReporting(false)} />}
    </>
  );
}
