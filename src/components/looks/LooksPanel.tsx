import { useEffect, useState, type ReactNode } from "react";
import { User, Users } from "@/components/icons";
import { PieceById } from "@/components/chess/PieceGlyph";
import { AnimationSwitch } from "@/components/fx/AnimationSwitch";
import { CaptureStylePicker } from "@/components/fx/CaptureStylePicker";
import type { PieceDef, PieceId } from "@/game/types";
import { DEFAULT_SET } from "@/looks/catalog";
import { useLooks, VariantLooks } from "@/looks/context";
import { saveLookPrefs, useLookPrefs, type LookPrefs } from "@/looks/prefs";
import { pullLookPrefs, pushLookPrefs } from "@/looks/sync";
import type { PieceLook, VariantArt } from "@/looks/types";
import { LookPickerDialog } from "./LookPicker";
import { SkinRequest } from "./SkinRequest";
import { BoardPicker, BoardSample, SetPicker, SetSample } from "./SetPicker";

/** Who a choice is for: this player's own screen, or everyone who opens the game. */
export type Audience = "me" | "everyone";

export const LOOKS_LINE = "Change how your pieces and board look. The rules stay the same.";

interface Props {
  /** The look this game's maker chose. */
  art?: VariantArt | null;
  /** Only when the player can edit this game. Turns on the "Who sees it" choice. */
  maker?: {
    audience: Audience;
    onAudience: (a: Audience) => void;
    onArt: (art: VariantArt | undefined) => void;
    /** Pieces in the game, for changing one on its own. */
    pieces: PieceDef[];
  };
}

/** Everything about looks in one place: who sees it, the set and the board. */
export function LooksPanel({ art, maker }: Props) {
  const everyone = maker?.audience === "everyone";
  return (
    <div className="space-y-6">
      {maker ? (
        <Part title="Who sees it">
          <div role="radiogroup" aria-label="Who sees it" className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
            <Who
              icon={<User aria-hidden className="h-5 w-5" />}
              name="Just me"
              selected={!everyone}
              onClick={() => maker.onAudience("me")}
            />
            <Who
              icon={<Users aria-hidden className="h-5 w-5" />}
              name="Everyone who plays my game"
              selected={everyone}
              onClick={() => maker.onAudience("everyone")}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {everyone
              ? "Players can still pick their own look for their screen."
              : "This changes every game you open. Nobody else sees it."}
          </p>
        </Part>
      ) : (
        <p className="text-sm text-muted-foreground">
          This changes every game you open. Nobody else sees it.
        </p>
      )}
      {maker && everyone ? <ForEveryone art={art ?? {}} maker={maker} /> : <ForMe art={art} />}
      <SkinRequest />
    </div>
  );
}

function ForMe({ art }: { art?: VariantArt | null }) {
  const prefs = useLookPrefs();
  useEffect(() => void pullLookPrefs(), []);
  const change = (patch: Partial<LookPrefs>) => {
    const next = { ...prefs, ...patch };
    saveLookPrefs(next);
    void pushLookPrefs(next);
  };
  return (
    <>
      <Part title="Chess set" line="One style for all your pieces.">
        <SetPicker
          value={prefs.set}
          onChange={(set) => change({ set })}
          autoLabel="Let each game choose"
          auto={
            <VariantLooks asMade art={art}>
              <SetSample />
            </VariantLooks>
          }
        />
        <OwnPieces />
      </Part>
      <Part title="Board" line="The colors of the squares.">
        <BoardPicker
          value={prefs.board}
          onChange={(board) => change({ board })}
          autoLabel="Let each game choose"
          auto={
            <VariantLooks asMade art={{ ...art, set: prefs.set ?? art?.set }}>
              <CurrentBoard />
            </VariantLooks>
          }
        />
      </Part>
      <AnimationSwitch />
    </>
  );
}

function ForEveryone({ art, maker }: { art: VariantArt; maker: NonNullable<Props["maker"]> }) {
  const [editing, setEditing] = useState<PieceId | null>(null);
  const set = (patch: VariantArt) => maker.onArt(tidyArt({ ...art, ...patch }));
  const setLook = (id: PieceId, look: PieceLook | null) => {
    const looks = { ...art.looks };
    if (look) looks[id] = look;
    else delete looks[id];
    set({ looks });
    setEditing(null);
  };
  const piece = maker.pieces.find((p) => p.id === editing);

  return (
    <>
      <Part title="Chess set" line="One style for all your pieces.">
        <SetPicker
          value={art.set ?? DEFAULT_SET}
          onChange={(id) => set({ set: id ?? undefined })}
        />
        <OwnPieces />
      </Part>
      <Part title="Board" line="The colors of the squares.">
        <BoardPicker
          value={art.board ?? null}
          onChange={(id) => set({ board: id ?? undefined })}
          autoLabel="Match the chess set"
          auto={
            <VariantLooks asMade art={{ set: art.set }}>
              <CurrentBoard />
            </VariantLooks>
          }
        />
      </Part>
      <Part title="Captures" line="What happens to a piece when it's taken.">
        <CaptureStylePicker value={art.capture} onChange={(capture) => set({ capture })} />
      </Part>
      {maker.pieces.length > 0 && (
        <Part title="One piece" line="Tap a piece to give it a different look in this game.">
          <div className="flex flex-wrap gap-1.5">
            {maker.pieces.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditing(p.id)}
                title={p.name}
                aria-label={`Change the look of ${p.name}`}
                className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-md border bg-piece-tile hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  art.looks?.[p.id] ? "prism-edge" : ""
                }`}
              >
                <PieceById id={p.id} color="w" def={p} className="text-2xl" />
              </button>
            ))}
          </div>
        </Part>
      )}
      {piece && (
        <LookPickerDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={`${piece.name} in this game`}
          value={art.looks?.[piece.id]}
          onChange={(look) => setLook(piece.id, look)}
          onReset={art.looks?.[piece.id] ? () => setLook(piece.id, null) : undefined}
        />
      )}
    </>
  );
}

/** Drops empty fields, so a variant nobody styled stores nothing extra. */
export function tidyArt(art: VariantArt): VariantArt | undefined {
  const out: VariantArt = {};
  if (art.set && art.set !== DEFAULT_SET) out.set = art.set;
  if (art.board) out.board = art.board;
  if (art.looks && Object.keys(art.looks).length > 0) out.looks = art.looks;
  if (art.capture) out.capture = art.capture;
  return Object.keys(out).length > 0 ? out : undefined;
}

function OwnPieces() {
  return <p className="text-xs text-muted-foreground">Pieces you made keep their own picture.</p>;
}

function CurrentBoard() {
  return <BoardSample theme={useLooks().board} />;
}

function Part({ title, line, children }: { title: string; line?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="font-display text-base font-semibold">{title}</h3>
        {line && <p className="text-sm text-muted-foreground">{line}</p>}
      </div>
      {children}
    </section>
  );
}

function Who({
  icon,
  name,
  selected,
  onClick,
}: {
  icon: ReactNode;
  name: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex min-h-14 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected ? "prism-edge" : "hover:border-foreground/40"
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0">{name}</span>
    </button>
  );
}
