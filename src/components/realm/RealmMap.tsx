import { Link, useLocation } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import beginning from "@/assets/realms/beginning.webp";
import fogPicture from "@/assets/realms/fog.webp";
import prismDark from "@/assets/realms/prism-dark.webp";
import prismLit from "@/assets/realms/prism-lit.webp";
import theCastle from "@/assets/realms/the-escape.webp";
import stormyCastle from "@/assets/realms/the-roof.webp";
import { Check, Lock, MessageSquare, Play, Trophy } from "@/components/icons";
import { useLeaders } from "@/components/leaders/useLeaders";
import { RANKED_REALM } from "@/lib/leaders";
import { BackArrow } from "@/components/shell/PageBar";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { HeartButton } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { builtinPost, postKey, short } from "@/lib/post";
import { openComments, usePost } from "@/lib/social-store";
import { cn } from "@/lib/utils";
import { useQuestProgress } from "@/quests/progress";
import { LEVEL_NAMES, LEVELS, questOf, type Level } from "@/quests/quests";
import { COLS, insideOf, isOpen, lightOf, mapOf, questsIn, taleAfter, taleSeen, rememberSeen, storyBegun, TILT, waitsFor, type Realm, type Square } from "@/quests/realms";
import "@/quests/frame/tale.css";
import { RealmTrailer } from "./RealmTrailer";
import { SoundButton } from "@/components/audio/SoundSettings";
import { MapMusic } from "./MapMusic";

const MapTale = lazy(() => import("./MapTale"));
const QuestLeadersSheet = lazy(() => import("@/components/leaders/QuestLeadersSheet"));

// The map measures itself in cqw, a hundredth of its own width, so it looks the same on every screen.
const U = 100 / COLS; // a square's width
const RH = U * TILT; // and how tall it looks
/** What a place on the map is called, under its picture. */
const NAMED = "absolute z-[3] -translate-x-1/2 whitespace-nowrap pb-2 pt-1 text-center [text-shadow:0_1px_3px_#000,0_0_12px_#070a10,0_0_22px_#070a10]";
const NAME = "block font-display text-[clamp(14px,4.4cqw,18px)] font-bold leading-tight";
const MAIN = "prism-main on-dark pointer-events-auto flex h-full w-full items-center justify-center rounded-sm px-3 font-display text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
/** The hardest level won, if any. */
const bestOf = (levels: Level[] = []): Level | undefined => LEVELS.filter((l) => levels.includes(l)).at(-1);
const w = (n: number) => `${+n.toFixed(3)}cqw`;

/** A realm's quests on one long map, the story going up. Always dark, like the quests themselves. */
export function RealmMap({ realm }: { realm: Realm }) {
  const country = useMemo(() => mapOf(realm), [realm]), hall = useMemo(() => mapOf(realm, true), [realm]), within = useMemo(() => insideOf(realm), [realm]);
  const allTales = useMemo(() => (country.home ? [...country.tales, country.home] : country.tales), [country]), stops = [...country.stops, ...hall.stops];
  const progress = useQuestProgress();
  // The button comes by itself once enough players have won something here.
  const ranked = !!useLeaders("quests").data?.boards.quests && realm.id === RANKED_REALM, [ranks, setRanks] = useState(false);
  const moves = useAnimations();
  const won = questsIn(realm).filter((q) => progress?.won[q.id]?.length).map((q) => q.id);
  const waits = (quest: string) => (progress?.sure ? waitsFor(realm, quest, won, progress.begun) : undefined);
  // Some story comes up on its own once, on the way to the quest it leads to. It can be seen again any time.
  const [telling, setTelling] = useState<string>();
  const [trailerOpen, setTrailerOpen] = useState(false);
  const heard = (tale: string) => { const q = taleAfter(realm, tale); return !q || !progress?.sure || won.includes(q.id) ? undefined : q; };
  const ahead = progress && stops.find((s) => !won.includes(s.quest) && !waits(s.quest))?.quest;
  const tale = progress && allTales.find((t) => (t.before === ahead || (!ahead && !t.before && !!taleAfter(realm, t.tale) && won.includes(taleAfter(realm, t.tale)!.id))) && !heard(t.tale) && !taleSeen(t.tale));
  const next = tale ? undefined : ahead;
  const light = lightOf(realm, won);
  // The castle has a map of its own. It opens where the story goes on, until somebody goes in or out.
  const [chosen, setInside] = useState<boolean>();
  const inside = within.length > 0 && (chosen ?? (!tale && !!progress && (!ahead || within.includes(ahead))));
  const map = inside ? hall : country, mapTales = inside ? [] : allTales;
  const doorWaits = within[0] ? waits(within[0]) : undefined;

  // The first time, the story begins before the map shows at all. Until it's clear whether somebody
  // has been here before, there's only the dark. A notice about a comment leads straight to the map.
  const { hash } = useLocation();
  const [opening, setOpening] = useState<"unsure" | "plays" | "over" | undefined>(realm.beginning ? "unsure" : undefined);
  useLayoutEffect(() => {
    if (opening !== "unsure") return;
    if (taleSeen(realm.beginning!) || hash === "comments") setOpening(undefined);
    else if (progress) setOpening(storyBegun(realm, won, progress.begun) ? undefined : "plays");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);
  const comes: CSSProperties | undefined = opening === "over" && moves ? { animation: "st-in .7s ease-out" } : undefined;
  const hidden = opening === "unsure" || opening === "plays";
  const begin = () => { rememberSeen(realm.beginning!); setOpening("over"); };

  // A long map opens where the story goes on, or at its end. A short one only moves if that's out of sight.
  const spot = useRef<HTMLElement>(null);
  const at = (here: boolean) => (here ? (e: HTMLElement | null) => { spot.current = e; } : undefined);
  const known = !!progress;
  useEffect(() => {
    if (!known) return;
    if (spot.current) spot.current.scrollIntoView({ block: document.documentElement.scrollHeight > innerHeight * 1.5 ? "center" : "nearest" });
    else window.scrollTo(0, document.documentElement.scrollHeight);
  }, [known, inside]);
  const here = tale?.tale ?? next ?? stops.at(-1)?.quest, throughDoor = !!here && !inside && within.includes(here);

  const more = map.fog.at(-1)?.name;

  return (
    <>
    {realm.id === "dark-prism" && !hidden && !telling && !trailerOpen && <MapMusic />}
    <div inert={hidden} className="flex min-h-dvh flex-col bg-[#0c1113] text-[#f3f5f8] [color-scheme:dark]">
      <div style={comes}
        className="relative mx-auto flex w-full max-w-[480px] flex-1 flex-col overflow-clip sm:[mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]">
        {/* Stays at hand on a map longer than the screen. */}
        <div className="sticky top-0 z-30 h-0">
          <div className="absolute inset-x-1 top-[calc(0.25rem+env(safe-area-inset-top))] flex items-center justify-between [--heart:oklch(0.78_0.13_12)] [&_:is(a,button)]:drop-shadow-[0_1px_3px_#000] [&_:is(a,button):hover]:bg-white/10 [&_:is(a,button):not([aria-pressed=true])]:text-[#f3f5f8]">
            <div className="flex items-center">
              <BackArrow to="/lobby" />
              {realm.id === "dark-prism" && <RealmTrailer compact onOpenChange={setTrailerOpen} />}
              {ranked && (
                <Button variant="ghost" size="icon" className="w-auto min-w-11 gap-1.5 px-1.5 text-sm" onClick={() => setRanks(true)} aria-label="Leaders">
                  <Trophy aria-hidden /> <span className="max-[399px]:hidden">Leaders</span>
                </Button>
              )}
            </div>
            <div className="flex items-center"><SoundButton /><Talk realm={realm} /></div>
          </div>
        </div>
        {/* The sky lies behind the map, so the last quest can stand up into it. */}
        <header className="relative bg-[linear-gradient(#0c1113,#1f2640)] pt-[env(safe-area-inset-top)] text-center">
          <Stars />
          {/* The heart and the comments need the room beside "Realm" on a narrow phone. */}
          <h1 className="relative z-20 pt-[1.15rem] font-display text-[21px] font-bold leading-tight tracking-wide">
            <span className="mb-2 block font-body text-[10.5px] font-semibold uppercase tracking-[0.25em] text-[#b8c2cf] max-[399px]:opacity-0">Realm</span>
            {realm.name}
            {(inside || realm.subtitle) && <span className="mt-1 block font-body text-[11px] font-semibold uppercase tracking-[0.25em] text-[#d9c48a]">{inside ? "Inside the castle" : realm.subtitle}</span>}
          </h1>
          <Prism light={light} />
        </header>
        <div className={cn("relative z-10 -mt-px grow [container-type:inline-size]", within.length > 0 && !known && "invisible")}>
          {/* Under a short map on a tall screen, the country just goes on. */}
          <div aria-hidden className="absolute inset-0 bg-repeat-y" style={inside ? { backgroundImage: `url(${realm.hall})`, backgroundSize: "100% auto" } : { backgroundImage: `url(${realm.country})`, backgroundSize: "100% auto", backgroundPosition: `left top ${w(-((((2 - map.rows) % 16) + 16) % 16) * RH)}` }} />
          <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(#1f2640,rgb(31_38_64/0.62)_45%,transparent)]" />
          <div className="relative" style={{ height: `calc(${w(map.rows * RH)} + 3.5rem + env(safe-area-inset-bottom))` }}>
            <div className="absolute inset-x-0 top-0" style={{ height: w(map.rows * RH) }}>
              {!inside && map.home && <WayHome way={map.home.way} rows={map.rows} lit={!heard(map.home.tale)} moves={moves} />}
              <Path map={map} won={won} moves={moves} />
              {/* The far ones first, so a near one stands in front. */}
              {[...map.stops].reverse().map((s) => {
                const quest = questOf(s.quest)!, best = bestOf(progress?.won[s.quest]);
                const { src, wide, tall, foot } = s.picture;
                const place = { left: w((s.col + 0.5 - wide / 2) * U), width: w(wide * U), bottom: w((s.row + 1) * RH - 1.5 - (1 - foot) * wide * tall * U) };
                // Still there to see, in the dark. The words under it say what opens it.
                if (waits(s.quest)) return <img key={s.quest} src={src} alt="" draggable={false} width={600} height={Math.round(600 * tall)} className="absolute z-[1] h-auto brightness-[0.42] saturate-[0.35]" style={place} />;
                return (
                  <Link key={s.quest} ref={at(s.quest === here)} to="/quests/$id" params={{ id: s.quest }}
                    aria-label={`${quest.name}${best ? `, won on ${LEVEL_NAMES[best]}` : ""}`}
                    className="group absolute z-[1] block scroll-mb-44 scroll-mt-20 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    style={place}>
                    <img src={src} alt="" draggable={false} width={600} height={Math.round(600 * tall)}
                      className={cn("block h-auto w-full transition group-hover:brightness-110 group-active:brightness-90", s.quest === next && "realm-next", s.quest === next && moves && "realm-breathes")} />
                  </Link>
                );
              })}
              {mapTales.map((t) => {
                const { src, wide, tall, foot } = t.picture, first = heard(t.tale), size = { width: 340, height: Math.round(340 * tall) };
                const place = { left: w((t.col + 0.5 - wide / 2) * U), width: w(wide * U), bottom: w((t.row + 1) * RH - 1.5 - (1 - foot) * wide * tall * U) };
                if (first) return <img key={t.tale} src={src} alt="" draggable={false} {...size} className="absolute z-[1] h-auto brightness-[0.42] saturate-[0.35]" style={place} />;
                return (
                  <button key={t.tale} ref={at(t.tale === here)} onClick={() => setTelling(t.tale)} aria-label={t.name} style={place}
                    className="group absolute z-[1] block scroll-mb-44 scroll-mt-20 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                    <img src={src} alt="" draggable={false} {...size}
                      className={cn("block h-auto w-full transition group-hover:brightness-110 group-active:brightness-90", t === tale && "realm-next", t === tale && moves && "realm-breathes")} />
                  </button>
                );
              })}
              {within.length > 0 && !inside && (
                <button ref={at(throughDoor)} disabled={!!doorWaits} onClick={() => setInside(true)}
                  aria-label={doorWaits ? undefined : "Go inside the castle"}
                  className="group absolute left-1/2 z-[3] flex -translate-x-1/2 flex-col items-center scroll-mb-44 scroll-mt-20 rounded-lg text-center [text-shadow:0_1px_3px_#000,0_0_12px_#070a10,0_0_22px_#070a10] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  style={{ top: `calc(100% - ${w(6.1 * RH)})` }}>
                  <img src={stormyCastle} alt="" draggable={false} width={240} height={240} style={{ width: w(2.3 * U) }}
                    className={cn("block h-auto transition group-enabled:group-hover:brightness-110", doorWaits && "brightness-[0.42] saturate-[0.35]", throughDoor && "realm-next", throughDoor && moves && "realm-breathes")} />
                  <span className={cn(NAME, "mt-1 whitespace-nowrap", doorWaits && "text-[#c3ccd6]")}>Inside the castle</span>
                  <span className="mt-0.5 flex items-center justify-center gap-1 whitespace-nowrap text-[13px] leading-tight text-[#c3ccd6]">
                    {doorWaits ? <><Lock className="h-4 w-4" /> Win {doorWaits.name} first</> : `${within.filter((q) => won.includes(q)).length} of ${within.length} won`}
                  </span>
                </button>
              )}
              {inside && map.stops[0] && (
                <button onClick={() => setInside(false)}
                  className="group absolute z-[3] flex flex-col items-center gap-1 rounded-lg text-center [text-shadow:0_1px_3px_#000,0_0_12px_#070a10,0_0_22px_#070a10] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  style={{ left: w(4.7 * U), width: w(2.6 * U), top: `calc(100% - ${w((map.stops[0].row + 2.6) * RH)})` }}>
                  <img src={theCastle} alt="" draggable={false} width={240} height={227} className="block h-auto w-4/5 transition group-hover:brightness-110" />
                  <span className="whitespace-nowrap font-display text-[clamp(13px,3.9cqw,16px)] font-bold leading-tight">Back outside</span>
                </button>
              )}
              {!inside && realm.beginning && map.stops[0] && (
                <button onClick={() => setTelling(realm.beginning)} aria-label="How it began"
                  className="group absolute z-[3] flex flex-col items-center gap-1.5 text-center [text-shadow:0_1px_3px_#000,0_0_12px_#070a10,0_0_22px_#070a10] focus-visible:outline-none"
                  style={{ left: w((map.stops[0].col < COLS / 2 ? 4.6 : 0.4) * U), width: w(3 * U), top: `calc(100% - ${w((map.stops[0].row + 2.6) * RH)})` }}>
                  <span className="relative block w-3/5 overflow-hidden rounded-full border-2 border-[#d9c48e] shadow-[0_3px_14px_#000a] group-focus-visible:ring-2 group-focus-visible:ring-white">
                    <img src={beginning} alt="" draggable={false} width={240} height={240} className="block h-auto w-full transition group-hover:brightness-110" />
                    <span className="absolute inset-0 grid place-items-center bg-black/25"><Play aria-hidden className="h-1/3 w-1/3 fill-white text-white drop-shadow-[0_1px_4px_#000]" /></span>
                  </span>
                  <span className="whitespace-nowrap font-display text-[clamp(13px,3.9cqw,16px)] font-bold leading-tight">How it began</span>
                </button>
              )}
              {map.fog.map((f) => <Fog key={f.from} {...f} moves={moves} />)}
              {map.fog.map((f) => f.name && (
                <div key={f.name} className={cn(NAMED, "left-1/2 text-[#c3ccd6]")} style={{ bottom: w(((f.from + f.to) / 2) * RH) }}>
                  <span className={NAME}>{f.name}</span>
                  <span className="mt-0.5 block text-[13px] leading-tight">Still to come</span>
                </div>
              ))}
              {mapTales.map((t) => {
                const first = heard(t.tale), look = { left: w((t.col + 0.5) * U), top: `calc(100% - ${w(t.row * RH)})` };
                return first ? (
                  <div key={t.tale} className={cn(NAMED, "text-[#c3ccd6]")} style={look}>
                    <span className={NAME}>{t.name}</span>
                  </div>
                ) : <button key={t.tale} tabIndex={-1} aria-hidden onClick={() => setTelling(t.tale)} className={NAMED} style={look}><span className={NAME}>{t.name}</span></button>;
              })}
              {map.stops.map((s) => {
                const best = bestOf(progress?.won[s.quest]), first = waits(s.quest);
                // The long names in the castle would touch the left edge.
                const place = { left: w((s.col + 0.5) * U + (inside && s.col < 2 ? 2.4 : 0)), top: `calc(100% - ${w(s.row * RH)})` };
                const name = <span className={NAME}>{questOf(s.quest)!.name}</span>;
                if (first) return (
                  <div key={s.quest} className={cn(NAMED, "text-[#c3ccd6]")} style={place}>
                    {name}
                    <span className="mt-0.5 flex items-center justify-center gap-1 text-[13px] leading-tight"><Lock className="h-4 w-4" /> Win {first.name} first</span>
                  </div>
                );
                // The picture's link says all this already, so the name is only one more place to tap.
                return (
                  <Link key={s.quest} to="/quests/$id" params={{ id: s.quest }} tabIndex={-1} aria-hidden className={NAMED} style={place}>
                    {name}
                    {best && <span className="mt-0.5 flex items-center justify-center gap-1 text-[13px] leading-tight text-[#dfe5ec]"><Check className="h-4 w-4 text-[#a9dfc0]" /> Won on {LEVEL_NAMES[best]}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div style={comes} className="pointer-events-none sticky bottom-0 z-20 -mt-24 bg-[linear-gradient(transparent,rgb(12_17_19/0.92)_55%,#0c1113)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-10">
        <div className="mx-auto flex h-13 max-w-[448px] items-center justify-center">
          {tale ? (
            <button onClick={() => setTelling(tale.tale)} className={MAIN}>Go to {tale.name.replace(/^The /, "the ")}</button>
          ) : next ? (
            <Link to="/quests/$id" params={{ id: next }} className={MAIN}>
              {progress?.begun.includes(next) ? "Carry on" : "Play"} {questOf(next)!.name}
            </Link>
          ) : progress && (
            <p className="text-[15px] text-[#b8c2cf]">{more ? `${more} is still to come` : isOpen(realm) ? "More quests are on the way" : "You won every quest"}</p>
          )}
        </div>
      </div>
      {ranks && <Suspense><QuestLeadersSheet onClose={() => setRanks(false)} /></Suspense>}
      {telling && <Suspense><MapTale key={telling} id={telling} onDone={() => { rememberSeen(telling); setTelling(undefined); }} /></Suspense>}
    </div>
    {hidden && <Dark onSkip={opening === "unsure" ? begin : undefined} />}
    {opening === "plays" && <Suspense fallback={<Dark onSkip={begin} />}><MapTale id={realm.beginning!} first onDone={begin} /></Suspense>}
    </>
  );
}

/** Nothing to see yet, but Skip is where it's going to be. */
function Dark({ onSkip }: { onSkip?: () => void }) {
  return <div className="st-dark"><div className="st st-film">{onSkip && <button className="st-skip" onClick={onSkip}>Skip</button>}</div></div>;
}

/** The heart, the comments and the share box, as on a quest's own page. */
function Talk({ realm }: { realm: Realm }) {
  const post = useMemo(() => builtinPost(realm), [realm]);
  const { comments } = usePost(post);
  // A notice about an answer leads here.
  const { hash } = useLocation();
  useEffect(() => { if (hash === "comments") openComments(post); }, [hash, post]);
  return (
    <div data-social={postKey(post)} className="flex items-center">
      <HeartButton post={post} />
      <Button variant="ghost" size="icon" className="w-auto min-w-11 gap-1.5 px-1.5 text-sm tabular-nums" onClick={() => openComments(post)}
        aria-label={`Comments on ${realm.name}${comments ? `, ${comments} so far` : ""}`}>
        <MessageSquare aria-hidden /> {comments > 0 && short(comments)}
      </Button>
      <ShareGameButton name={realm.name} path={`/realms/${realm.id}`} image={realm.share} size="icon" variant="ghost" iconOnly />
    </div>
  );
}

const LIGHTS = ["#f0a9b4", "#efd2a0", "#a9dfc0", "#9ccbf0", "#c9b2f0"];

/** Squares of the country's own chessboard. They light up from every quest that's won to the next. */
function Path({ map, won, moves }: { map: ReturnType<typeof mapOf>; won: string[]; moves: boolean }) {
  const squares = map.stops.flatMap((s, i): { at: Square; lit: boolean }[] => {
    const lit = won.includes(s.quest);
    return [[s.col, s.row] as Square, ...(map.legs[i] ?? [])].map((at) => ({ at, lit }));
  });
  let turn = 0;
  return (
    <div aria-hidden>
      {squares.map(({ at: [c, r], lit }, i) => {
        const place: CSSProperties = { left: w(c * U + 1.2), bottom: w(r * RH + 0.85), width: w(U - 2.4), height: w(RH - 1.7) };
        const [a, b] = [LIGHTS[i % 5], LIGHTS[(i + 1) % 5]];
        return (
          <span key={i} className="absolute rounded-[3px] border border-[#aebccd]/40 bg-[#39424f] shadow-[0_2px_0_rgb(5_7_12/0.55)]" style={place}>
            {lit && (
              <span className={cn("absolute -inset-px rounded-[3px] border border-white/75", moves && "realm-lights")}
                style={{ background: `linear-gradient(rgb(255 255 255/0.5), transparent 70%), linear-gradient(135deg, ${a}, ${b})`, boxShadow: `0 0 14px 2px ${a}99`, animationDelay: `${250 + 70 * turn++}ms` }} />
            )}
          </span>
        );
      })}
    </div>
  );
}

/** The way home, as somebody would draw it on a map: dots from the last quest back down to the castle. */
function WayHome({ way, rows, lit, moves }: { way: Square[]; rows: number; lit: boolean; moves: boolean }) {
  const at = way.map(([c, r]) => [c * U, (rows - r) * RH] as const), last = at[at.length - 1]!, before = at[at.length - 2]!;
  // A curve through every point.
  const d = at.slice(1).reduce((path, [x, y], i) => {
    const a = at[Math.max(0, i - 1)]!, b = at[i]!, e = at[i + 2] ?? [x, y];
    return `${path}C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (e[0] - b[0]) / 6} ${y - (e[1] - b[1]) / 6} ${x} ${y}`;
  }, `M${at[0]![0]} ${at[0]![1]}`);
  const turn = (Math.atan2(last[1] - before[1], last[0] - before[0]) * 180) / Math.PI;
  return (
    <svg aria-hidden viewBox={`0 0 100 ${rows * RH}`} className={cn("pointer-events-none absolute inset-0 h-full w-full overflow-visible", lit ? "opacity-95" : "opacity-35")} fill="none" stroke={lit ? "#f5d78c" : "#c3ccd6"} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#05070c" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="0 3" className={lit && moves ? "realm-home" : undefined} />
      <path d={d} strokeWidth={1.2} strokeDasharray="0 3" className={lit && moves ? "realm-home" : undefined} />
      <path d="M-2.2 -2.2L0 0L-2.2 2.2" strokeWidth={1.1} transform={`translate(${last[0]} ${last[1]}) rotate(${turn})`} />
    </svg>
  );
}

/** Two banks sliding past each other. Each is two of the same picture side by side, so it never ends. */
function Fog({ from, to, moves }: { from: number; to: number; moves: boolean }) {
  const tall = (to - from) * RH * 1.75, bottom = ((from + to) / 2) * RH - tall / 2;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 z-[2] overflow-hidden" style={{ bottom: w(bottom), height: w(tall) }}>
      {[0, 1].map((k) => (
        <div key={k} className={cn("absolute left-0 top-0 h-full bg-repeat-x", moves && "realm-drifts")}
          style={{ width: w(320), backgroundImage: `url(${fogPicture})`, backgroundSize: `${w(160)} 100%`, ...(k ? { scale: "1 0.8", animationDirection: "reverse", animationDuration: "140s", backgroundPositionX: w(70), opacity: 0.9 } : {}) }} />
      ))}
    </div>
  );
}

/** What the realm is named after. It fills with light from below as its quests are won. */
function Prism({ light }: { light: number }) {
  // The crystal takes up this part of its picture.
  const line = 12 + light * 76;
  const mask = light >= 1 ? undefined : `linear-gradient(to top, #000 ${line - 6}%, transparent ${line + 6}%)`;
  return (
    <div className="relative z-20 mx-auto h-[104px] w-[78px]" role="img" aria-label={light ? `The prism, ${Math.round(light * 100)}% lit` : "The prism, dark"}>
      <span className="absolute left-1/2 top-1/2 h-52 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(217_204_255/0.85),rgb(158_203_240/0.3)_50%,transparent)] transition-opacity duration-1000" style={{ opacity: 0.12 + light * 0.75 }} />
      <img src={prismDark} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      {light > 0 && <img src={prismLit} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ maskImage: mask, WebkitMaskImage: mask }} />}
    </div>
  );
}

const STARS = (() => {
  let n = 7;
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 60 }, () => ({ x: next() * 412, y: next() * 150, r: 0.4 + next() * 0.8, o: 0.2 + next() * 0.6 }));
})();

function Stars() {
  return (
    <svg aria-hidden viewBox="0 0 412 150" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="#dfe8ff">
      {STARS.map((s, i) => <circle key={i} cx={+s.x.toFixed(1)} cy={+s.y.toFixed(1)} r={+s.r.toFixed(2)} opacity={+s.o.toFixed(2)} />)}
    </svg>
  );
}
