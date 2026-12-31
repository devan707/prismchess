import { useMemo, useState, type ReactNode } from "react";
import { CatchBoundary, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PieceById } from "@/components/chess/PieceGlyph";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { mayReplaceWork } from "@/components/designer/mayReplaceWork";
import { Button } from "@/components/ui/button";
import { buildRegistry } from "@/game/pieces";
import { STANDARD_ID } from "@/game/standard";
import { linesOf } from "@/game/sentences";
import { findTemplate, swapPiece } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";
import { pieceInWords } from "@/game/wish-check";
import { saveWork } from "@/lib/sandbox-work";
import { adminReadSupportAbout } from "@/lib/support.functions";
import { VariantLooks } from "@/looks/context";

/** The game and piece a player put with their message, to look at and to try. */
export function SupportAbout({ id }: { id: string }) {
  const read = useServerFn(adminReadSupportAbout);
  const { data, isLoading, isError } = useQuery({ queryKey: ["support-about", id], queryFn: () => read({ data: { id } }), staleTime: Infinity });
  if (isLoading) return <p role="status" className="text-xs text-muted-foreground">Loading what it&rsquo;s about…</p>;
  if (isError || !data) return <p className="text-xs text-muted-foreground">Couldn&rsquo;t load the game or piece that came with this.</p>;
  return (
    <div className="space-y-2">
      {data.game && <Safe name={data.game.name}><Game {...data.game} /></Safe>}
      {data.piece && <Safe name={data.piece.name}><Piece {...data.piece} /></Safe>}
    </div>
  );
}

/** A broken game may be the very thing they write about, so it mustn't take this page with it. */
const Safe = ({ name, children }: { name: string; children: ReactNode }) => (
  <CatchBoundary getResetKey={() => name} errorComponent={() => <p className="rounded-lg border p-3">{name} can&rsquo;t be shown. That may be the problem itself.</p>}>{children}</CatchBoundary>
);

const Page = ({ link }: { link: string | null }) =>
  link ? <Button asChild variant="outline" className="h-11"><a href={link} target="_blank" rel="noreferrer">Open its page</a></Button> : null;

function Game({ name, link, design }: { name: string; link: string | null; design: Design | null }) {
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const copy = async () => {
    if (!design || !(await mayReplaceWork())) return;
    saveWork({ name, description: "", design });
    void navigate({ to: "/sandbox", search: { open: "work" } });
  };
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <p className="[overflow-wrap:anywhere]"><span className="text-muted-foreground">Game: </span><span className="font-medium">{name}</span>{!link && <span className="text-xs text-muted-foreground"> {design ? "(not shared, this is their own copy)" : "(not shared, and it couldn't be sent along)"}</span>}</p>
      {show && design && <Board design={design} />}
      <div className="flex flex-wrap gap-2">
        {design && <Button variant="outline" className="h-11" onClick={() => setShow(!show)}>{show ? "Hide the board" : "Show the board"}</Button>}
        {design && <Button variant="outline" className="h-11" onClick={() => void copy()}>Try a copy</Button>}
        <Page link={link} />
      </div>
    </div>
  );
}

function Board({ design }: { design: Design }) {
  const registry = useMemo(() => buildRegistry(design.customPieces), [design]);
  return <VariantLooks art={design.art} asMade><div className="max-w-sm"><DesignerBoard still design={design} registry={registry} selectedSquare={null} onSelectSquare={() => {}} /></div></VariantLooks>;
}

function Piece({ name, link, def }: { name: string; link: string | null; def: PieceDef }) {
  const navigate = useNavigate();
  const copy = async () => {
    if (!(await mayReplaceWork())) return;
    // Normal chess with it where the Knights stood, so it can be moved right away.
    saveWork({ name: "", description: "", design: swapPiece(findTemplate(STANDARD_ID)!.build(), "N", def) });
    void navigate({ to: "/sandbox", search: { open: "work" } });
  };
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex gap-3">
        <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-piece-tile text-[2.6rem]"><PieceById id={def.id} color="w" def={def} /></span>
        <div className="min-w-0 flex-1">
          <p className="[overflow-wrap:anywhere]"><span className="text-muted-foreground">Piece: </span><span className="font-medium">{name}</span>{!link && <span className="text-xs text-muted-foreground"> (not shared)</span>}</p>
          <p className="whitespace-pre-wrap text-xs text-muted-foreground [overflow-wrap:anywhere]">{pieceInWords(linesOf(def))}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11" onClick={() => void copy()}>Try it on a board</Button>
        <Page link={link} />
      </div>
    </div>
  );
}
