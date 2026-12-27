import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { compileOption, type MoveOption } from "@/game/customMovement";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { MovementSpec, PieceDef } from "@/game/types";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Button } from "@/components/ui/button";
import { FirstMoveMark, MoveMark, ShootMark } from "@/components/chess/MoveMarks";
import { squareStyle, useLooks } from "@/looks/context";
import { POWERS, REACHES } from "@/game/powers";
import { RotateCcw, Sparkles, Swords, Shield, Eraser } from "@/components/icons";

type Occupant = "self" | "ally" | "enemy";
type Tool = "enemy" | "ally" | "erase";

interface Props {
  def: PieceDef;
  options: MoveOption[];
  rangedSpec?: MovementSpec;
  size?: number;
}

interface Target {
  r: number;
  c: number;
  /** As on the board: attack is an empty square where it could take as well. */
  kind: "move" | "attack" | "capture" | "ranged" | "power" | "bring";
  conditional: boolean;
  /** It can also shoot here. */
  shoots?: boolean;
}

/** Interactive playtest board — click the piece to highlight legal squares,
 *  click a target to move (or ranged-capture). Use the toolbar to drop
 *  allies/enemies on the board and try out captures, blocks and slides. */
export function PieceTestBoard({ def, options, rangedSpec, size = 9 }: Props) {
  const initial = useMemo(() => {
    const m = new Map<string, Occupant>();
    const center = Math.floor(size / 2);
    m.set(`${center},${center}`, "self");
    return m;
  }, [size]);

  const [board, setBoard] = useState<Map<string, Occupant>>(initial);
  const [selfPos, setSelfPos] = useState<{ r: number; c: number }>({
    r: Math.floor(size / 2),
    c: Math.floor(size / 2),
  });
  const [selected, setSelected] = useState(false);
  const [tool, setTool] = useState<Tool>("enemy");
  const [hasMoved, setHasMoved] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  const power = def.power;
  const [powerOn, setPowerOn] = useState(false);
  useEffect(() => { if (!selected) setPowerOn(false); }, [selected]);
  const hops = options.some((o) => o.steps.length === 1 && o.steps[0].jumps && o.steps[0].over);

  const inBounds = (r: number, c: number) => r >= 0 && r < size && c >= 0 && c < size;

  /** Compute legal destinations from current self position given current board. */
  const targets = useMemo<Target[]>(() => {
    if (!selected) return [];
    if (powerOn && power) {
      const { on, self } = POWERS[power.does];
      const around = on === "around";
      const works = (occ: Occupant | undefined) => (around ? !!occ : on === "empty" ? !occ : occ === (on === "own" ? "ally" : "enemy"));
      return Array.from({ length: size * size }, (_, i) => ({ r: Math.floor(i / size), c: i % size }))
        .filter(({ r, c }) => (r === selfPos.r && c === selfPos.c ? self : REACHES[around ? "next" : power.reach].test(r - selfPos.r, c - selfPos.c) && works(board.get(`${r},${c}`))))
        .map((sq) => ({ ...sq, kind: on === "empty" ? "bring" : "power", conditional: false }));
    }
    const out: Target[] = [];
    const seen = new Map<string, Target>();
    const add = (t: Target) => {
      const key = `${t.r},${t.c}`;
      const prev = seen.get(key);
      // capture beats move (more useful), conditional only if no unconditional version exists
      if (!prev) {
        seen.set(key, t);
        out.push(t);
      } else if (prev.conditional && !t.conditional) {
        Object.assign(prev, t);
      } else if (prev.kind === "move" && t.kind === "attack" && prev.conditional === t.conditional) {
        prev.kind = "attack";
      }
    };

    for (const opt of options) {
      const c = compileOption(opt);
      if (c.error) continue;
      const cond = opt.condition !== "none";
      if (cond && hasMoved) continue; // "from-starting-square" only on first move
      const kind = opt.kind;

      for (const o of c.spec.leaps ?? []) {
        const r = selfPos.r + o.dr, cc = selfPos.c + o.dc;
        if (!inBounds(r, cc)) continue;
        const occ = board.get(`${r},${cc}`);
        const n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
        if (o.over && !Array.from({ length: n - 1 }, (_, k) => board.has(`${selfPos.r + (o.dr * (k + 1)) / n},${selfPos.c + (o.dc * (k + 1)) / n}`)).includes(true)) continue;
        if (occ === "self" || occ === "ally") continue;
        if (occ === "enemy") {
          if (kind === "move-only") continue;
          add({ r, c: cc, kind: "capture", conditional: cond });
        } else {
          if (kind === "capture-only") continue;
          add({ r, c: cc, kind: kind === "move-only" ? "move" : "attack", conditional: cond });
        }
      }

      for (const d of c.spec.slides ?? []) {
        const max = d.max && d.max > 0 ? d.max : size;
        let r = selfPos.r + d.dr, cc = selfPos.c + d.dc, n = 0;
        while (inBounds(r, cc) && n < max) {
          const occ = board.get(`${r},${cc}`);
          // On its way to the one square it can land on.
          const passing = !!d.exact && n + 1 < max;
          if (occ === "self" || occ === "ally") break;
          if (occ === "enemy") {
            if (kind !== "move-only" && !passing) add({ r, c: cc, kind: "capture", conditional: cond });
            break;
          }
          if (kind !== "capture-only" && !passing) add({ r, c: cc, kind: kind === "move-only" ? "move" : "attack", conditional: cond });
          r += d.dr; cc += d.dc; n++;
        }
      }
    }

    // ranged attacks — capture-only, don't move the piece.
    // Show the reach even when empty so the user knows where to place an enemy.
    for (const o of rangedSpec?.leaps ?? []) {
      const r = selfPos.r + o.dr, cc = selfPos.c + o.dc;
      if (!inBounds(r, cc)) continue;
      const occ = board.get(`${r},${cc}`);
      if (occ === "self" || occ === "ally") continue;
      const walks = seen.get(`${r},${cc}`);
      if (walks) walks.shoots = true;
      else add({ r, c: cc, kind: "ranged", conditional: occ !== "enemy" });
    }

    return out;
  }, [selected, options, rangedSpec, selfPos, board, hasMoved, size, power, powerOn]);

  const pushLog = (msg: string) => setLog((l) => [msg, ...l].slice(0, 5));

  const handleCellClick = (r: number, c: number) => {
    const key = `${r},${c}`;
    const occ = board.get(key);
    // If a target is highlighted there, perform the action.
    const tgt = targets.find((t) => t.r === r && t.c === c);
    // A ranged target without an enemy on it is just a reach indicator —
    // fall through to the tool so the user can drop an enemy there.
    const fireable = tgt && !(tgt.kind === "ranged" && occ !== "enemy");
    if (selected && fireable) {
      const next = new Map(board);
      if (powerOn && power) {
        const at = coord(r, c, size);
        const here = `${selfPos.r},${selfPos.c}`;
        const moves = power.does === "swap" || power.does === "teleport";
        if (moves) {
          if (power.does === "swap") next.set(here, "ally");
          else next.delete(here);
          next.set(key, "self");
          setSelfPos({ r, c });
          setHasMoved(true);
        } else if (power.does === "take") next.delete(key);
        else if (power.does === "turn" || POWERS[power.does].brings) next.set(key, "ally");
        else if (power.does === "blast") {
          for (const t of targets) next.delete(`${t.r},${t.c}`);
          next.set(here, "self");
        }
        pushLog({
          take: `Its power took the enemy at ${at}.`,
          freeze: `It froze the enemy at ${at} for two turns.`,
          turn: `The enemy at ${at} is on your side now.`,
          blast: `It blew up with ${targets.length - 1} around it. In a game it would be gone too.`,
          shield: `${occ === "self" ? "It" : `The friend at ${at}`} is safe for two turns.`,
          swap: `It traded places with the friend at ${at}.`,
          teleport: `It teleported to ${at}.`,
          return: `Its power put a piece at ${at}.`,
          summon: `Its power put a piece at ${at}.`,
        }[power.does]);
      } else if (tgt!.kind === "ranged") {
        next.delete(key);
        pushLog(`Ranged-captured enemy at ${coord(r, c, size)}.`);
      } else {
        // move (and capture if enemy was there)
        next.delete(`${selfPos.r},${selfPos.c}`);
        if (tgt!.kind === "capture") pushLog(`Captured enemy at ${coord(r, c, size)}.`);
        else pushLog(`Moved to ${coord(r, c, size)}.`);
        next.set(key, "self");
        setSelfPos({ r, c });
        setHasMoved(true);
      }
      setBoard(next);
      setSelected(false);
      return;
    }

    // Click on self: toggle selection
    if (occ === "self") {
      setSelected((s) => !s);
      return;
    }

    // Otherwise, use the active tool to edit the board.
    setSelected(false);
    const next = new Map(board);
    if (tool === "erase") next.delete(key);
    else if (occ === tool) next.delete(key); // toggle off
    else next.set(key, tool);
    setBoard(next);
  };

  const { board: theme } = useLooks();

  const reset = () => {
    setBoard(initial);
    setSelfPos({ r: Math.floor(size / 2), c: Math.floor(size / 2) });
    setSelected(false);
    setHasMoved(false);
    setLog([]);
  };

  const clearOthers = () => {
    const next = new Map<string, Occupant>();
    next.set(`${selfPos.r},${selfPos.c}`, "self");
    setBoard(next);
    setSelected(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="pick" aria-pressed={tool === "enemy"} onClick={() => setTool("enemy")}>
          <Swords className="h-4 w-4" /> Enemy
        </button>
        <button type="button" className="pick" aria-pressed={tool === "ally"} onClick={() => setTool("ally")}>
          <Shield className="h-4 w-4" /> Friend
        </button>
        <button type="button" className="pick" aria-pressed={tool === "erase"} onClick={() => setTool("erase")}>
          <Eraser className="h-4 w-4" /> Erase
        </button>
        <Button type="button" size="sm" variant="ghost" onClick={clearOthers} className="h-11">
          Clear pieces
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={reset} className="h-11">
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
      </div>

      <div
        className="grid border border-border rounded-sm overflow-hidden w-full max-w-[320px] aspect-square select-none"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--square": `${320 / size}px`,
        } as CSSProperties}
      >
        {Array.from({ length: size * size }).map((_, i) => {
          const r = Math.floor(i / size), c = i % size;
          const occ = board.get(`${r},${c}`);
          const tgt = targets.find((t) => t.r === r && t.c === c);
          const isSelfSel = occ === "self" && selected;
          return (
            <button
              type="button"
              key={i}
              onClick={() => handleCellClick(r, c)}
              className="relative flex items-center justify-center aspect-square text-stone-900 cursor-pointer hover:brightness-110 transition"
              style={squareStyle(theme, (r + c) % 2 === 0)}
            >
              {/* target highlight */}
              {tgt && (tgt.kind === "power" ? <MoveMark kind="swap" /> : tgt.kind === "bring" ? <MoveMark kind="bring" /> : tgt.kind === "ranged"
                ? <ShootMark hit={occ === "enemy"} className="absolute z-[2] h-[58%] w-[58%]" />
                : tgt.shoots && (tgt.kind === "move" || tgt.kind === "attack")
                ? <ShootMark walks={tgt.kind} className="absolute z-[2] h-[66%] w-[66%]" />
                : <MoveMark kind={tgt.kind} />)}
              {tgt?.conditional && tgt.kind !== "ranged" && <FirstMoveMark />}
              {isSelfSel && <span className="absolute inset-0 bg-board-highlight" />}
              {occ === "self" && (
                <span className="relative z-10 leading-none" style={{ fontSize: Math.min(24, Math.floor(250 / size)) }}>
                  <PieceById id={def.id} color="w" def={def} className="text-[1em]" />
                </span>
              )}
              {(occ === "enemy" || occ === "ally") && (
                <span className="relative z-10 leading-none" style={{ fontSize: Math.min(22, Math.floor(230 / size)) }}>
                  <PieceById id="P" color={occ === "enemy" ? "b" : "w"} def={PIECE_LIBRARY.P} className="text-[1em]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {power && (
        <button type="button" className="pick min-h-11 px-3 text-sm" aria-pressed={powerOn && selected} onClick={() => { setPowerOn(!(powerOn && selected)); setSelected(true); }}>
          <Sparkles className="h-4 w-4" /> Try its power
        </button>
      )}

      <p className="text-xs text-muted-foreground leading-snug">
        {selected && powerOn ? (targets.length ? POWERS[power!.does].ask : `Put ${POWERS[power!.does].on === "own" ? "a friend" : "an enemy"} on the board first.`)
          : selected && !targets.length && hops ? "Put a piece in its way, so it has something to jump over."
          : selected ? "Tap a lit square to go there." : "Tap your piece to see where it can go."}
        {hasMoved && " Its first-move options come back when you reset."}
      </p>

      {log.length > 0 && (
        <ul className="text-xs text-muted-foreground space-y-0.5">
          {log.map((l, i) => (<li key={i}>• {l}</li>))}
        </ul>
      )}
    </div>
  );
}

function coord(r: number, c: number, size: number) {
  // Show relative-to-center coordinates so it reads like a chess offset.
  const center = Math.floor(size / 2);
  const dr = center - r; // forward = positive
  const dc = c - center;
  const ns = dr === 0 ? "" : dr > 0 ? `${dr}↑` : `${-dr}↓`;
  const ew = dc === 0 ? "" : dc > 0 ? `${dc}→` : `${-dc}←`;
  return [ns, ew].filter(Boolean).join(" ") || "center";
}
