import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Shield } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useServerFn } from "@tanstack/react-start";
import { adminPurgeStaleChallenges } from "@/lib/admin.functions";
import { deskCount } from "@/lib/desk.functions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const LOOK = "h-11 min-w-11 shrink-0 gap-1 border-destructive/40 bg-destructive/10 px-0 text-destructive hover:bg-destructive/20 hover:text-destructive sm:px-3";

/** An admin has one panel for everything, with its own menu. The number is how much waits there, and the dot means something new came in. */
function DeskLink() {
  const read = useServerFn(deskCount);
  const { data } = useQuery({ queryKey: ["desk-count"], queryFn: () => read(), staleTime: 60_000, refetchInterval: 120_000, retry: false });
  const n = data?.count ?? 0, news = data?.news ?? 0;
  return (
    <Link to="/admin" aria-label={["Admin", n && `${n} waiting`, news && `${news} new ${news === 1 ? "notice" : "notices"}`].filter(Boolean).join(", ")} className={cn(buttonVariants({ variant: "outline", size: "sm" }), LOOK, "relative", n > 0 && "max-sm:px-2")}>
      <Shield className="h-4 w-4 sm:h-3 sm:w-3" />
      <span className="hidden text-xs font-semibold tracking-wide sm:inline">ADMIN</span>
      {n > 0 && <span className="text-xs font-semibold tabular-nums">{n > 99 ? "99+" : n}</span>}
      {news > 0 && <span aria-hidden className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red-600 ring-2 ring-background" />}
    </Link>
  );
}

/** The staff button in the top bar: an admin's desk, or a moderator's quick links. */
export function AdminBadge() {
  const { isAdmin, isModOrAdmin } = useIsAdmin();
  const purge = useServerFn(adminPurgeStaleChallenges);
  if (!isModOrAdmin) return null;
  if (isAdmin) return <DeskLink />;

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
          aria-label="Moderator tools"
          variant="outline"
          size="sm"
          className={LOOK}
        >
          <Shield className="h-4 w-4 sm:h-3 sm:w-3" />
          <span className="hidden text-xs font-semibold tracking-wide sm:inline">MOD</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1">
        <Link to="/admin/reports" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Reports and messages</Link>
        <Link to="/admin/art" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Pictures</Link>
        <Link to="/admin/content" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Games and pieces</Link>
        <Link to="/admin/announcements" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Announcements</Link>
        <Link to="/admin/audit" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Staff log</Link>
        <Link to="/admin/stats" className="block rounded px-3 py-2.5 text-sm hover:bg-accent">Numbers</Link>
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
