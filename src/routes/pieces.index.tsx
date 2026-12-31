import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/share";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { listDiscoveryPieces } from "@/lib/piece-builder.functions";
import { adminSetCustomPieceFlags, adminDeleteCustomPiece } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { PieceCard, type SharedPiece as Row } from "@/components/social/PieceCard";
import { AppShell } from "@/components/shell/AppShell";
import { EmptyState } from "@/components/ui/empty-state";
import { Plus } from "@/components/icons";

export const Route = createFileRoute("/pieces/")({
  head: () => ({
    links: canonical("/pieces"),
    meta: [
      { title: "Custom piece library · Prism Chess" },
      { name: "description", content: "Browse player-designed chess pieces. Like your favorites and drop them into your own custom games." },
    ],
  }),
  component: PiecesIndex,
});

function PiecesIndex() {
  const [newest, setNewest] = useState<Row[]>([]);
  const [popular, setPopular] = useState<Row[]>([]);
  const [archive, setArchive] = useState<Row[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const fetchDiscovery = useServerFn(listDiscoveryPieces);

  const refresh = async () => {
    const d = await fetchDiscovery().catch(() => null);
    setState(d ? "ready" : "failed");
    if (!d) return;
    setNewest(d.newest);
    setPopular(d.popular);
    setArchive(d.archive);
  };

  useEffect(() => { void refresh(); /* eslint-disable-next-line */ }, []);

  const all = newest.length + popular.length + archive.length;
  return (
    <AppShell
      title="Pieces"
      back="/discover"
      intro="Made by players. Add any of them to your own games."
      width="cards"
      actions={<Button asChild size="sm" className="h-11"><Link to="/pieces/new"><Plus /> New piece</Link></Button>}
    >
      {all === 0 ? (
        state === "loading" ? (
          <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : state === "failed" ? (
          <EmptyState art="offline" title="Couldn't load the pieces" line="Check your connection, then try again.">
            <Button onClick={() => void refresh()}>Try again</Button>
          </EmptyState>
        ) : (
          <EmptyState art="pieces" title="No shared pieces yet" line="Make one, and players will find it here.">
            <Button asChild><Link to="/pieces/new">Make a piece</Link></Button>
          </EmptyState>
        )
      ) : (
        <div className="space-y-6">
          <Section title="New" rows={newest} reload={refresh} />
          <Section title="Popular" rows={popular} reload={refresh} />
          <Section title="Older" rows={archive} reload={refresh} />
        </div>
      )}
    </AppShell>
  );
}

function Section({ title, rows, reload }: { title: string; rows: Row[]; reload: () => Promise<void> | void }) {
  const { isModOrAdmin } = useIsAdmin();
  const setFlags = useServerFn(adminSetCustomPieceFlags);
  const del = useServerFn(adminDeleteCustomPiece);
  if (rows.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="title-section">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
            <PieceCard key={row.id} piece={row} staff={
              <AdminMenu
                show={isModOrAdmin}
                actions={[
                  { label: "Hide from feeds", onClick: async () => { await setFlags({ data: { pieceId: row.id, isHidden: true } }); await reload(); } },
                  { label: "Feature", onClick: async () => { await setFlags({ data: { pieceId: row.id, isFeatured: true } }); await reload(); } },
                  { label: "Delete piece", destructive: true, confirm: `Delete "${row.name}"?`, onClick: async () => { await del({ data: { pieceId: row.id } }); await reload(); } },
                ]}
              />
            } />
        ))}
      </ul>
    </section>
  );
}
