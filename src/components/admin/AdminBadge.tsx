import { Link } from "@tanstack/react-router";
import { Shield } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useServerFn } from "@tanstack/react-start";
import { adminPurgeStaleChallenges } from "@/lib/admin.functions";
import { toast } from "sonner";

/** The staff button in the top bar, with a popover of quick admin links. */
export function AdminBadge() {
  const { isAdmin, isModOrAdmin } = useIsAdmin();
  const purge = useServerFn(adminPurgeStaleChallenges);
  if (!isModOrAdmin) return null;

  const onPurge = async () => {
    try {
      const r = await purge({});
      toast.success(r.count === 1 ? "Cleared 1 old game" : `Cleared ${r.count} old games`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't clear them");
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={isAdmin ? "Admin tools" : "Moderator tools"}
          variant="outline"
          size="sm"
          className="h-11 w-11 shrink-0 gap-1 border-destructive/40 bg-destructive/10 px-0 text-destructive hover:bg-destructive/20 hover:text-destructive sm:w-auto sm:px-3"
        >
          <Shield className="h-4 w-4 sm:h-3 sm:w-3" />
          <span className="hidden text-xs font-semibold tracking-wide sm:inline">{isAdmin ? "ADMIN" : "MOD"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1">
        <Link to="/admin/reports" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Reports and messages</Link>
        <Link to="/admin/art" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Pictures</Link>
        <Link to="/admin/content" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Games and pieces</Link>
        <Link to="/admin/announcements" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Announcements</Link>
        <Link to="/admin/audit" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Staff log</Link>
        <Link to="/admin/stats" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Numbers</Link>
        {isAdmin && <Link to="/admin/npcs" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">NPCs</Link>}
        {isAdmin && (
          <Link to="/admin/users" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Players</Link>
        )}
        <button
          onClick={onPurge}
          className="block w-full rounded px-3 py-2.5 text-left text-sm hover:bg-accent"
        >
          Clear old open games
        </button>
      </PopoverContent>
    </Popover>
  );
}
