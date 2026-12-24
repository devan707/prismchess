import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PieceBuilderForm, type PieceBuilderInitial } from "@/components/pieces/PieceBuilderForm";
import { PieceSavedDialog, type PieceSavedPrompt } from "@/components/pieces/PieceSavedDialog";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { getMyPieceBySlug, getPieceBySlug } from "@/lib/piece-builder.functions";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import type { PieceDef } from "@/game/types";

const EMAIL_ASKED_KEY = "pc:emailAskedAfterPiece";

export const Route = createFileRoute("/pieces/new")({
  validateSearch: (search: Record<string, unknown>) => ({
    from: typeof search.from === "string" ? search.from : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Create a custom piece — Prism Chess" },
      { name: "description", content: "Design a custom chess piece: define its movement step-by-step, pick an AI-generated icon, and save it to your library or publish to the community." },
    ],
  }),
  component: NewPiece,
});

function NewPiece() {
  const navigate = useNavigate();
  const { from } = Route.useSearch();
  const getMine = useServerFn(getMyPieceBySlug);
  const getPublic = useServerFn(getPieceBySlug);
  const fetchProfile = useServerFn(getMyProfile);
  const [savedPrompt, setSavedPrompt] = useState<PieceSavedPrompt | null>(null);

  const leave = () => navigate({ to: "/sandbox" });

  const afterSave = async (def: PieceDef) => {
    try {
      const profile = await fetchProfile({});
      if (profile?.onboarded === false) {
        setSavedPrompt({ pieceName: def.name, ask: "setup" });
        return;
      }
      if (profile?.age_confirmed && !profile.marketing_opt_in && !localStorage.getItem(EMAIL_ASKED_KEY)) {
        localStorage.setItem(EMAIL_ASKED_KEY, "1");
        setSavedPrompt({ pieceName: def.name, ask: "email" });
        return;
      }
    } catch {
      /* the piece is saved either way */
    }
    leave();
  };

  const { data: source, isLoading } = useQuery({
    queryKey: ["piece-template", from],
    queryFn: async () => {
      if (!from) return null;
      // Try the user's own piece first (preserves "duplicate one of mine" UX).
      // If not found (not signed in, or someone else's piece), fall back to the
      // public detail fetch so any public piece can be remixed.
      const { data: sess } = await supabase.auth.getSession();
      const mine = sess.session ? await getMine({ data: { slug: from } }).catch(() => null) : null;
      if (mine) return { ...mine, _ownByMe: true as const };
      const pub = await getPublic({ data: { slug: from } });
      if (!pub) return null;
      const myId = sess.session?.user.id ?? null;
      return { ...pub, _ownByMe: !!myId && pub.author_id === myId };
    },
    enabled: !!from,
  });

  const template: PieceBuilderInitial | undefined = source
    ? {
        pieceId: source.id,
        slug: source.slug,
        name: source.name,
        description: source.description ?? "",
        def: source.def as unknown as PieceDef,
        visibility: ((source as { visibility?: string }).visibility as "private" | "public") ?? "private",
        imageUrl: (source as { image_url?: string | null }).image_url ?? null,
      }
    : undefined;

  const isRemix = !!source && !(source as { _ownByMe?: boolean })._ownByMe;


  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="max-w-5xl mx-auto px-4 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/sandbox">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" /> Sandbox
            </Button>
          </Link>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {template
                ? (isRemix ? `Remix "${template.name.replace(/ \(copy\)$/, "")}"` : `Duplicate "${template.name.replace(/ \(copy\)$/, "")}"`)
                : "Create a custom piece"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {template
                ? (isRemix
                    ? "Saves as your own new piece — change the name and tweak something so it's distinct. The original is not affected."
                    : "Saves as a new piece — change the name and tweak something so it's distinct.")
                : "Define how your piece moves, then save it private or publish to the community library."}
            </p>
          </div>
        </div>
        <Link to="/pieces">
          <Button variant="outline" size="sm">Browse pieces</Button>
        </Link>
      </header>
      <main className="max-w-5xl mx-auto px-4 pb-12">
        {from && isLoading ? (
          <div className="text-sm text-muted-foreground py-12 text-center">Loading source piece…</div>
        ) : (
          <PieceBuilderForm
            // `key` forces a fresh form state once the template arrives.
            key={template?.pieceId ?? "blank"}
            template={template}
            onSaved={(_id, def) => void afterSave(def)}
          />
        )}
      </main>
      <PieceSavedDialog prompt={savedPrompt} onDone={leave} />
    </div>
  );
}
