import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lookFor } from "@/components/looks/look-for";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Hammer } from "@/components/icons";
import { MoreShards } from "@/components/levels/MoreShards";
import { AccountSheet } from "@/components/pieces/maker/AccountSheet";
import { useChest } from "@/components/pieces/maker/Chest";
import { askMade, freshGameIdeas, WizardCard, type AskMade, type Said } from "@/components/pieces/maker/Wizard";
import { gameIdeaFor, type GameIdea } from "@/game/game-ideas";
import { gameAsksFrom, openGameAsks, type GameAsk } from "@/game/game-talk";
import { checkGame, gameAsAnswer, looksPicked, STOCK, type GameSpell } from "@/game/game-wish";
import { PIECE_LIBRARY } from "@/game/pieces";
import { STANDARD_ID } from "@/game/standard";
import { dropOwn, keepOwn } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";
import { castGame } from "@/lib/game-wizard.functions";
import { ensurePlayer, getAccountUser } from "@/lib/guest";
import { roomFor, saveDraft } from "@/lib/make-draft";
import { askLost, gameTried, rememberThen, setAskNow, setGameTried, takeThen } from "@/lib/piece-draft";
import { signInTo, signUpTo } from "@/lib/redirect-after-auth";
import { lostDrawing } from "@/lib/chest.functions";
import { gameAskLine, gameBase, notNow, runsLow, SHARDS } from "@/lib/shards";
import { Button } from "@/components/ui/button";
import { squareStyle, useLooks } from "@/looks/context";
import type { NotCast } from "@/lib/wizard.functions";
import { BY_HAND, heSaid, remember, type Turn } from "@/game/wizard-talk";
import { wordsFor } from "@/game/which-maker";
import { AskWizard, FrontDoor } from "./FrontDoor";
import { Templates } from "./Templates";

/** New pieces get a look by their name. One that nothing fits wears a piece that isn't in this game. */
function dress(design: Design, was?: Design, looks: GameIdea["looks"] = {}, picked: Record<string, string> = {}): Design {
  const had = new Set(was?.customPieces.map((d) => d.id)), on = new Set<string>(design.placements.map((p) => p.pieceId));
  const spare = STOCK.filter((id) => !on.has(id) && !["K", "G", "L", "Q", "R", "B", "N", "P"].includes(id));
  // The game's own pieces can wear another picture, and keep what the player gave them.
  const own = Object.entries(picked).flatMap(([id, name]) => {
    const look = on.has(id) && PIECE_LIBRARY[id] && name !== PIECE_LIBRARY[id].name && !design.art?.looks?.[id] ? lookFor(name) : undefined;
    return look && !(look.from === "set" && look.piece === id) ? [[id, look] as const] : [];
  });
  return {
    ...design,
    ...(own.length ? { art: { ...design.art, looks: { ...Object.fromEntries(own), ...design.art?.looks } } } : {}),
    customPieces: design.customPieces.map((d): PieceDef => (had.has(d.id) || d.look || d.imageUrl ? d
      : { ...d, look: looks[d.name] ?? lookFor(d.name) ?? lookFor(picked[d.name]) ?? { from: "set", piece: spare.shift() ?? "A" } })),
  };
}
/** What he needs to know of a game. Its pictures stay here. */
const bare = ({ art: _a, ...d }: Design) => ({ ...d, customPieces: d.customPieces.map(({ imageUrl: _i, look: _l, needs: _n, ...rest }) => rest) });
/** What a game takes on the device, twice over: as it was made, and as they change it. */
const GAME_ROOM = 60_000;
const plain = (d: Design) => JSON.stringify(gameAsAnswer(d, ""));

/** Asking him for a game, or for a change to one. The game is null when there's only something to say. */
export function useGameWizard() {
  const cast = useServerFn(castGame);
  const { chest, setChest, guest, look } = useChest();
  const [busy, setBusy] = useState(false);
  const lose = useServerFn(lostDrawing);
  /** His answer never came, so what it took goes back. */
  const giveBack = async (id: string) => {
    const res = await lose({ data: { id } });
    setAskNow(null);
    if (res.chest) setChest(res.chest);
    return res.back;
  };
  // They closed the page while he was at it.
  useEffect(() => {
    const id = guest === false && askLost();
    if (id) void giveBack(id).then((n) => { if (n) toast.message("The Wizard's answer got lost on the way", { id: "lost-ask", description: `Your ${n} shards are back in your chest.` }); }, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);

  const wish = async (text: string, was?: { design: Design; name: string; about?: string }, past: Turn[] = [], fix?: AskMade): Promise<{ game: GameSpell | null; said: Said; asks?: GameAsk[]; past?: Turn[]; /** He only answered a question. */ told?: true }> => {
    const visitor = guest ?? !(await getAccountUser().catch(() => null));
    setBusy(true);
    try {
      const idea = was ? undefined : gameIdeaFor(text);
      let lost: number | null = null, room: number | undefined, took: number | undefined, answer: unknown = idea?.answer, say: string | undefined, missing: string | undefined, not: NotCast | undefined, mine = chest, ask: AskMade | undefined;
      const id = crypto.randomUUID();
      if (!idea) try {
        if (visitor) await ensurePlayer();
        if (!visitor && !fix) setAskNow(id);
        const res = await cast({ data: { id, text, was: was && { ...was, design: bare(was.design) } as never, ...(past.length ? { past: past as never } : {}), ...(fix ? { fix: { id: fix.id, wish: fix.wish } } : {}) } });
        setAskNow(null);
        if (res.chest) { setChest(res.chest); mine = res.chest; }
        if (res.ok && res.answer === null) return { game: null, told: true, said: { you: text, title: "", line: res.say }, past: remember(past, { you: text, he: res.say ?? "" }) };
        if (res.ok) { answer = JSON.parse(res.answer!); ({ say, missing, room, took } = res); ask = askMade(res.ask, text, fix); } else not = res.why;
      } catch {
        // No word from him: he may have made it, and then it was paid for. When there's no connection for this either, it goes back later.
        lost = visitor || fix ? 0 : await giveBack(id).catch(() => 0);
        if (!lost) void look();
      }
      const got = answer === undefined ? "" : checkGame(answer, was?.design);
      // What he missed himself is in his answer. What he found when he looked it over came beside it.
      const read = typeof got === "string" || !missing ? got : { ...got, missing };
      if (typeof read === "string") {
        const until = notNow(not, visitor, mine, gameBase(!!was));
        if (lost !== null) return { game: null, said: { you: text, title: "The answer didn't come through", line: `${lost ? `Your ${lost} shards are back. ` : ""}Check your connection, then ask me again.`, ...(fix ? { fix } : {}) } };
        if (fix) return { game: null, said: not === "fixes" ? { you: text, title: until!, line: "Say it again as a new wish, or change it yourself." }
          : { you: text, title: until ?? "I couldn't put that right", line: until ? "You can still change it yourself. Tap a piece." : "Say it in other words. It's still free.", ...(until ? {} : { fix }) } };
        return { game: null, said: { you: text, title: until ?? "I couldn't make that one", line: until
          ? (was ? "You can still change it yourself. Tap a piece." : "You can still build it yourself.")
          : `${not || answer !== undefined || visitor ? "" : "It cost you nothing. "}Say it in other words, like "chess with dragons instead of rooks".` } };
      }
      const same = !!was && plain(read.design) === plain(was.design);
      if (fix && same && !read.missing) return { game: null, said: ask && ask.left > 0 ? { you: text, title: "That's how it is now", line: "Tell me what's different. It's still free.", fix: ask } : { you: text, title: "That's how it is now", ask: { ...fix, left: 0 } } };
      if (same && !read.missing && read.name === was.name) return { game: null, said: { you: text, title: "That's how it is now", line: "Tell me what's different, or tap a piece to change it." } };
      const game = { ...read, design: dress(read.design, was?.design, idea?.looks, looksPicked(answer)) };
      const design = game.design, raw = gameAsksFrom((answer as { asks?: unknown } | undefined)?.asks, design, read.ids, read.missing);
      // A change was said in so many words, so only he asks about that.
      const asks = raw.length || was ? raw : openGameAsks(design, text, design.customPieces.map((d) => d.id));
      // As many new pieces as they could pay for, and the wish needed more. That's nothing for the maker of the game to add.
      const short = !!read.missing && room !== undefined && read.fresh >= room;
      const said: Said = {
        ...(asks.length ? { asks } : {}), you: text, ...(took ? { took } : {}), ...(read.missing && !short ? { missing: read.missing } : {}), ...(ask ? { ask } : {}),
        title: short ? "Your shards weren't enough for all of it" : read.missing ? "The game can't do all of that yet" : was ? (same ? `It's called ${read.name} now` : "Done") : `Here's ${read.name}`,
        line: [read.missing ? `Here's the closest I can make. What's missing: ${read.missing.replace(/[.\s]+$/, "")}.${short ? ` Each new piece takes ${SHARDS.newPiece} shards.` : ""}` : "", say ?? read.about ?? "", visitor || was || asks.length ? "" : "Tap a piece to change it, or tell me."].filter(Boolean).join(" "),
      };
      const from: Turn[] = was && !past.length ? [{ you: BY_HAND, he: "", made: gameAsAnswer(was.design, was.name, was.about) }] : past;
      return { game, asks, said, past: remember(from, { you: text, he: heSaid(said), made: gameAsAnswer(design, game.name, game.about) }) };
    } finally {
      setBusy(false);
    }
  };

  /** What an ask costs: for a change to the game that's there, or for a new one. */
  const price = (free: boolean, change = true) => (chest || (guest && free)) && (
    <>
      <div className="flex min-h-9 items-center">{chest ? gameAskLine(chest, change) : free ? "Your first one needs no account." : ""}</div>
      {chest && runsLow(chest) && <MoreShards chest={chest} className="mt-1.5" />}
    </>
  );
  return { wish, busy, guest, price, setChest };
}

/** Four squares with pieces on them, for a whole game. */
function FourSquares() {
  const { board } = useLooks();
  return (
    <span aria-hidden className="grid h-14 w-14 shrink-0 grid-cols-2 overflow-hidden rounded-lg text-[1.5rem]">
      {([["N", "b"], null, null, ["K", "w"]] as const).map((p, i) => (
        <span key={i} className="flex items-center justify-center" style={squareStyle(board, i === 0 || i === 3)}>{p && <PieceById id={p[0]} color={p[1]} def={PIECE_LIBRARY[p[0]]} />}</span>
      ))}
    </span>
  );
}

/** On Create: a new game, built by hand, set up by the Wizard, or started from a board that's there already. */
export function MakeGame() {
  const navigate = useNavigate();
  const { wish, busy, guest, price } = useGameWizard();
  const [ideas, setIdeas] = useState<GameIdea[]>([]);
  const [said, setSaid] = useState<Said | null>(null);
  const [gate, setGate] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [way, setWay] = useState<"hand" | "wizard">("hand");
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  useEffect(() => {
    setIdeas(freshGameIdeas()); setTried(gameTried());
    // They come from the piece maker with words for him.
    if (wordsFor("game")) setWay("wizard");
  }, []);

  const make = async (text: string) => {
    // A visitor gets one game from him.
    if (gameTried() && (guest ?? !(await getAccountUser().catch(() => null)))) return setGate(text);
    setSaid(null);
    // Looked at before he's paid, and not after.
    if (!roomFor(GAME_ROOM)) return setSaid({ you: text, title: "There's no room left on this device", line: "Delete a game you don't need, then ask me again." });
    const { game, said: now, asks, past } = await wish(text);
    if (!game) return setSaid(now);
    const { name, about, design } = game, id = keepOwn({ name, about, design });
    if (!id || !saveDraft(id, { name, about, design, wizard: true, wish: text, said: now, asks, past })) {
      if (id) dropOwn(id);
      return void toast.error("There's no room left on this device for another game. Delete one you don't need.");
    }
    if (guest !== false && !(await getAccountUser().catch(() => null))) setGameTried();
    const open = () => void navigate({ to: "/make", search: { template: id } });
    // They went on to something else meanwhile. It waits on Create.
    if (here.current) open(); else toast.message(`The Wizard made ${name}`, { duration: 10_000, action: { label: "Open it", onClick: open } });
  };
  // Back with an account: he makes what they asked for.
  useEffect(() => {
    if (guest !== false) return;
    const text = takeThen("games");
    if (text) { setWay("wizard"); void make(text); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);

  return (
    <div className="min-w-0 space-y-3">
      {way === "hand" ? (
        <FrontDoor
          id="make-game" title="Make a game" line="Set up the board, pieces and rules. Then play it." art={<FourSquares />}
          build={<Button asChild className="px-2"><Link to="/make" search={{ template: STANDARD_ID }}><Hammer /> Build a game</Link></Button>}
          wizard={<Button variant="secondary" className="px-2" onClick={() => setWay("wizard")}><AskWizard /></Button>}
        ><Templates /></FrontDoor>
      ) : (
        <>
          <div><WizardCard
            makes="game"
            title="What game do you want to make?"
            line="The Wizard sets up the board and the pieces."
            hint="Chess with..."
            ideas={ideas} onWish={(t) => void make(t)} busy={busy} said={said} price={price(!tried, false)}
          /></div>
          {!busy && <button type="button" onClick={() => setWay("hand")} className="act mx-auto flex underline underline-offset-4">Build it yourself instead</button>}
        </>
      )}
      {busy && <p role="status" className="px-1 text-sm text-muted-foreground">The Wizard is setting up the board. This can take half a minute.</p>}
      {gate !== null && (
        <AccountSheet again onClose={() => setGate(null)} onGo={(how) => { rememberThen(gate, "games"); void navigate(how === "new" ? signUpTo() : signInTo()); }} />
      )}
    </div>
  );
}
