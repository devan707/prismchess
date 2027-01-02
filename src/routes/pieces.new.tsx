import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { emailAskAudience } from "@/lib/email-ask";
import { closeReminder, myProgress, reminderFits } from "@/lib/get-started";
import { MAKER_BAR, PieceBuilderForm, type PieceBuilderInitial } from "@/components/pieces/PieceBuilderForm";
import { PieceSavedDialog, type PieceSavedPrompt } from "@/components/pieces/PieceSavedDialog";
import type { MakeWay } from "@/components/make/TwoWays";
import { AppShell } from "@/components/shell/AppShell";
import { useState } from "react";
import { getMyPieceBySlug, getPieceBySlug } from "@/lib/piece-builder.functions";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import { getAccountUser } from "@/lib/guest";
import { addPieceToWork } from "@/lib/sandbox-work";
import type { PieceDef } from "@/game/types";

export const Route = createFileRoute("/pieces/new")({
  validateSearch: (search: Record<string, unknown>): { from?: string; for?: "game"; way?: MakeWay; start?: string } => ({
    from: typeof search.from === "string" ? search.from : undefined,
    // Came from the full editor, with a game open there.
    for: search.for === "game" ? "game" : undefined,
    // By hand or with the Wizard. Without it, the page asks.
    way: search.way === "hand" || search.way === "wizard" ? search.way : undefined,
    // Picked on Create: what a new piece starts from.
    start: typeof search.start === "string" ? search.start : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Create a custom piece · Prism Chess" },
      { name: "description", content: "Design a custom chess piece: build it yourself or tell the Wizard what it should do, try it on a board, and keep it or share it." },
    ],
  }),
  component: NewPiece,
});

function NewPiece() {
  const navigate = useNavigate();
  const { from, for: forGame, way, start } = Route.useSearch();
  const getMine = useServerFn(getMyPieceBySlug);
  const getPublic = useServerFn(getPieceBySlug);
  const fetchProfile = useServerFn(getMyProfile);
  const [savedPrompt, setSavedPrompt] = useState<PieceSavedPrompt | null>(null);

  // The new piece is waiting in the game that was open, or on a fresh board.
  const leave = () => navigate({ to: "/sandbox", search: { open: "work" } });

  const afterSave = async (def: PieceDef, slug?: string) => {
    addPieceToWork(def, !forGame);
    try {
      const profile = await fetchProfile({});
      if (profile?.onboarded === false) {
        setSavedPrompt({ pieceName: def.name, ask: "setup" });
        return;
      }
      // The first piece gets a next step. The email question waits for a later one.
      if (reminderFits("first-piece", await myProgress())) {
        void closeReminder("first-piece");
        setSavedPrompt({ pieceName: def.name, ask: "next", slug });
        return;
      }
      if ((await emailAskAudience()) === "player") {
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
      const me = await getAccountUser();
      const mine = me ? await getMine({ data: { slug: from } }).catch(() => null) : null;
      if (mine) return { ...mine, _ownByMe: true as const };
      const pub = await getPublic({ data: { slug: from } });
      if (!pub) return null;
      const myId = me?.id ?? null;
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


  const sourceName = template?.name.replace(/ \(copy\)$/, "");

  return (
    <AppShell
      title={!template ? "New piece" : `${isRemix ? "Remix" : "Copy"} ${sourceName}`}
      back="/create"
      width="wide"
      whole
      actions={<div id={MAKER_BAR} />}
      intro={template && "Saved as your own new piece. The original stays as it is."}
    >
      {from && isLoading ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <PieceBuilderForm
          // `key` forces a fresh form state once the template arrives.
          key={template?.pieceId ?? "blank"}
          template={template}
          way={way}
          start={start}
          onStarted={() => void navigate({ to: "/pieces/new", search: (was) => ({ ...was, way: "hand", start: undefined }), replace: true, resetScroll: false })}
          onWay={(next, replace) => void navigate({ to: "/pieces/new", search: (was) => ({ ...was, way: next }), replace, resetScroll: false })}
          onSaved={(_id, def, slug) => void afterSave(def, slug)}
        />
      )}
      <PieceSavedDialog prompt={savedPrompt} onDone={leave} />
    </AppShell>
  );
}
