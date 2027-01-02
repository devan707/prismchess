import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import {
  adminListUsers, adminSetRole, adminSuspendUser, adminRenameUser,
  adminSetFounder, adminStartDm,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";


import { AdminShell } from "@/components/admin/AdminShell";
import { ask, askText } from "@/components/ui/ask";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Crown, Hourglass, Mail, MoreHorizontal, Pencil, Shield } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => ({ meta: [{ title: "Players · Prism Chess" }] }),
  component: UsersPage,
});

type User = Awaited<ReturnType<typeof adminListUsers>>[number];

function UsersPage() {
  const fetchRole = useServerFn(getMyRole);
  const list = useServerFn(adminListUsers);
  const setRole = useServerFn(adminSetRole);
  const suspend = useServerFn(adminSuspendUser);
  const rename = useServerFn(adminRenameUser);
  const setFounder = useServerFn(adminSetFounder);
  const startDm = useServerFn(adminStartDm);
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<User[]>([]);


  useEffect(() => {
    fetchRole({}).then((r) => setAllowed(r.isAdmin)).catch(() => setAllowed(false));
  }, [fetchRole]);
  const reload = () => list({ data: { q } }).then(setRows).catch((e) => toast.error(String(e?.message ?? e)));
  useEffect(() => { if (allowed) reload(); }, [allowed]);

  if (allowed === null) return <AdminShell title="Players" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AdminShell>;
  if (!allowed) return <AdminShell title="Players" back="/more"><p className="py-10 text-center text-sm">This page is for staff.</p></AdminShell>;

  const toggleRole = async (u: User, role: "admin" | "moderator") => {
    const has = u.roles.includes(role);
    if (has && !(await ask({ title: `Take ${role} away from ${u.username}?`, yes: "Take it away", danger: true }))) return;
    try {
      await setRole({ data: { userId: u.id, role, grant: !has } });
      toast.success(has ? `Revoked ${role}` : `Granted ${role}`);
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const toggleSuspend = async (u: User) => {
    const isSuspended = u.suspended_until && new Date(u.suspended_until) > new Date();
    if (isSuspended) {
      try { await suspend({ data: { userId: u.id, until: null } }); toast.success("Unsuspended"); reload(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    } else {
      const days = await askText({ title: `Suspend ${u.username}?`, line: "They can't play online or post until it ends.", field: { label: "Days", value: "7" }, yes: "Suspend", danger: true });
      if (!days) return;
      const n = parseInt(days, 10);
      if (!Number.isFinite(n) || n <= 0) return;
      const until = new Date(Date.now() + n * 86400000).toISOString();
      try { await suspend({ data: { userId: u.id, until } }); toast.success("Suspended"); reload(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    }
  };
  const message = async (u: User) => {
    try {
      const { threadId } = await startDm({ data: { userId: u.id } });
      navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const makeFounder = async (u: User) => {
    if (!(await ask({ title: `Make ${u.username} the founder?`, line: "New players get a welcome message from this account.", yes: "Make founder" }))) return;
    try { await setFounder({ data: { userId: u.id } }); toast.success("Founder set"); reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  const doRename = async (u: User) => {
    const username = await askText({ title: `Rename ${u.username}`, line: "Small letters, numbers and underscores.", field: { label: "New username", value: u.username }, yes: "Rename" });
    if (!username) return;
    try { await rename({ data: { userId: u.id, username } }); toast.success("Renamed"); reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  return (
    <AdminShell title="Players" back="/more"><div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void reload(); }}>
        <Input
          aria-label="Search players"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name"
          className="flex-1"
        />
        <Button type="submit" variant="outline">Search</Button>
      </form>
      {rows.length === 0 && <EmptyState art="friends" title="No players match" />}
      <ul className="prism-panel divide-y rounded-xl border">
        {rows.map((u) => {
          const suspended = u.suspended_until && new Date(u.suspended_until) > new Date();
          return (
            <li key={u.id} className="flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <Link to="/u/$username" params={{ username: u.username }} className="block truncate font-medium hover:underline">{u.display_name || u.username}</Link>
                <p className="truncate text-xs text-muted-foreground">
                  @{u.username} · joined {new Date(u.created_at).toLocaleDateString()}
                  {u.roles.length > 0 && ` · ${u.roles.join(", ")}`}
                </p>
                {suspended && <p className="text-xs text-destructive">Suspended until {new Date(u.suspended_until!).toLocaleDateString()}</p>}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label={`Manage ${u.username}`}><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <DropdownMenuItem onSelect={() => void message(u)}><Mail /> Message</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void doRename(u)}><Pencil /> Rename</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void toggleRole(u, "moderator")}><Shield /> {u.roles.includes("moderator") ? "Take away moderator" : "Make moderator"}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void toggleRole(u, "admin")}><Shield /> {u.roles.includes("admin") ? "Take away admin" : "Make admin"}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void makeFounder(u)}><Crown /> Make founder</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void toggleSuspend(u)}><Hourglass /> {suspended ? "End suspension" : "Suspend"}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
    </div></AdminShell>
  );
}
