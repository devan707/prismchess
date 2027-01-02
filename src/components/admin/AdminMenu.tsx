import { useState } from "react";
import { Shield, MoreVertical } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

export type AdminAction = {
  label: string;
  onClick: () => Promise<unknown> | void;
  destructive?: boolean;
  confirm?: string;
};

/**
 * Small admin-only dropdown rendered inline next to user-generated content.
 * Hidden when `show` is false so non-admins see nothing.
 */
export function AdminMenu({ show, label = "Admin", actions, quiet }: { show: boolean; label?: string; actions: AdminAction[]; /** In a list, where every row has one. */ quiet?: boolean }) {
  const [busy, setBusy] = useState(false);
  if (!show || actions.length === 0) return null;

  const run = async (a: AdminAction) => {
    if (a.confirm && !(await ask({ title: a.confirm, yes: a.label, danger: a.destructive }))) return;
    setBusy(true);
    try {
      await a.onClick();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Admin action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={quiet ? "ghost" : "outline"}
          size="sm"
          disabled={busy}
          className={quiet ? "h-11 w-9 px-0 text-muted-foreground" : "gap-1 border-destructive/40 bg-destructive/10 px-2 text-destructive hover:bg-destructive/20 hover:text-destructive"}
          onClick={(e) => e.stopPropagation()}
        >
          {!quiet && <Shield className="h-3 w-3" />}
          <span className={quiet ? "sr-only" : "sr-only text-xs sm:not-sr-only"}>{label}</span>
          <MoreVertical className={quiet ? "h-4 w-4" : "h-3 w-3"} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel className="text-xs">Staff only</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {actions.map((a, i) => (
          <DropdownMenuItem
            key={i}
            onSelect={(e) => { e.preventDefault(); void run(a); }}
            className={a.destructive ? "text-destructive focus:text-destructive" : ""}
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
