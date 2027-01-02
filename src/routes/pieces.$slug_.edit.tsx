import { createFileRoute, Link, useNavigate, useRouter, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { MyChest } from "@/components/pieces/maker/Chest";
import { PieceBuilderForm, type PieceBuilderInitial } from "@/components/pieces/PieceBuilderForm";
import { AppShell } from "@/components/shell/AppShell";
import { EmptyState } from "@/components/ui/empty-state";
import { getMyPieceBySlug } from "@/lib/piece-builder.functions";
import type { PieceDef } from "@/game/types";

export const Route = createFileRoute("/pieces/$slug_/edit")({
  head: () => ({
    meta: [
      { title: "Edit piece · Prism Chess" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditPiece,
  errorComponent: ({ reset }) => {
    const router = useRouter();
    return (
      <AppShell title="Edit piece" back="/create">
        <EmptyState art="offline" title="Couldn't load this piece" line="Try again in a moment.">
          <Button onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </EmptyState>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell title="Edit piece" back="/create">
      <EmptyState art="lost" title="This piece isn't yours to edit" line="Only its maker can change it.">
        <Button asChild><Link to="/create">Your pieces</Link></Button>
      </EmptyState>
    </AppShell>
  ),
});

function EditPiece() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const getPiece = useServerFn(getMyPieceBySlug);

  const { data, isLoading } = useQuery({
    queryKey: ["my-piece-by-slug", slug],
    queryFn: () => getPiece({ data: { slug } }),
  });

  if (isLoading) {
    return (
      <AppShell title="Edit piece" back="/create">
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }
  if (!data) {
    throw notFound();
  }

  const initial: PieceBuilderInitial = {
    pieceId: data.id,
    slug: data.slug,
    name: data.name,
    description: data.description ?? "",
    def: data.def as unknown as PieceDef,
    visibility: (data.visibility as "private" | "public") ?? "private",
    imageUrl: data.image_url ?? null,
  };

  return (
    <AppShell
      title={`Edit ${data.name}`}
      back="/create"
      width="wide"
      whole
      intro="Your own shared games that use it change too. Other players' games keep their copy."
      actions={<><MyChest /><Button asChild size="sm" variant="outline" className="h-11"><Link to="/pieces/$slug" params={{ slug }}>View</Link></Button></>}
    >
      <PieceBuilderForm initial={initial} onSaved={() => navigate({ to: "/create" })} />
    </AppShell>
  );
}
