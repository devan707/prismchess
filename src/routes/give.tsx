import { useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import lightKeeper from "@/assets/badges/light-keeper.webp";
import sharedChest from "@/assets/shards/community-chest.webp";
import { CHEST_PICTURES, chestPicture } from "@/components/give/chests";
import { useGiving } from "@/components/give/GiveLink";
import { Heart, Loader2 } from "@/components/icons";
import { useChest } from "@/components/pieces/maker/Chest";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { broughtBy, day, dollars, drawings, GIFT, readAmount, weekday, type Giving, type Often, type Thanks } from "@/lib/gifts";
import { chooseBonus, giftThanks, putInCommunityChest, startGift, stopGiving } from "@/lib/gifts.functions";
import { signUpTo } from "@/lib/redirect-after-auth";
import { count, type Chest } from "@/lib/shards";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/give")({
  head: () => ({ meta: [{ title: "Give to the community chest · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (s: Record<string, unknown>): { thanks?: string } => (typeof s.thanks === "string" && /^[0-9a-f-]{36}$/.test(s.thanks) ? { thanks: s.thanks } : {}),
  component: GivePage,
});

function GivePage() {
  const { thanks } = Route.useSearch();
  return (
    <AppShell title={thanks ? "Thank you" : "Community chest"} back={thanks ? "/give" : "/more"} width="narrow">
      {thanks ? <ThankYou key={thanks} id={thanks} /> : <Give />}
    </AppShell>
  );
}

// ── Before ─────────────────────────────────────────────────────────────

function Give() {
  const { giving, look } = useGiving();
  const { chest, setChest } = useChest();
  return (
    <div className="space-y-5">
      <section className="flex items-center gap-4 px-1">
        <img src={sharedChest} alt="" width={112} height={112} className="h-28 w-28 shrink-0" />
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold leading-tight">Help keep it full</h2>
          <p className="mt-1 text-[0.95rem] text-foreground/85">One chest pays for what the AI makes for all players. Gifts pay for the AI and support the developer.</p>
          <p className="mt-1.5 text-sm text-muted-foreground">You never have to pay. Playing and building by hand are always free.</p>
        </div>
      </section>
      {!giving ? <Waiting />
        : !giving.on ? <p className="prism-panel rounded-xl border p-4 text-[0.95rem]">Giving isn't open yet.</p>
        : <>
          {giving.test && <p className="rounded-md border border-dashed p-3 text-sm">Test mode. Only staff see this, and no real money moves.</p>}
          {giving.weekly && <WeeklyGift giving={giving} onStopped={look} />}
          <GiftForm giving={giving} />
        </>}
      {!!chest?.extra && <PutBack chest={chest} onPut={setChest} />}
    </div>
  );
}

function GiftForm({ giving }: { giving: Giving }) {
  const start = useServerFn(startGift);
  const [often, setOften] = useState<Often>("once");
  const [pick, setPick] = useState<number | null>(GIFT.first);
  const [typed, setTyped] = useState("");
  const [may, setMay] = useState(false);
  const [name, setName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const amount = pick ?? readAmount(typed);

  // Coming back from the payment page with the browser's own arrow shows this page as it was.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  const go = async () => {
    if (!amount || busy) return;
    if (!may) { setWrong("Tick the first box to go on."); return; }
    setBusy(true); setWrong(null);
    const said = await start({ data: { dollars: amount, often, name, may } }).catch(() => ({ error: "That didn't work, and nothing was charged. Check your connection and try again." }));
    if ("to" in said) { window.location.assign(said.to); return; }
    setBusy(false); setWrong(said.error);
  };

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <div className="space-y-2.5">
        <div role="group" aria-label="How often" className="grid grid-cols-2 gap-2">
          <Choice on={often === "once"} onClick={() => setOften("once")}>Once</Choice>
          <Choice on={often === "weekly"} onClick={() => setOften("weekly")}>Every week<span className="block text-xs font-normal">Twice the bonus</span></Choice>
        </div>
        <div role="group" aria-label="How much" className="grid grid-cols-4 gap-2">
          {GIFT.picks.map((n) => <Choice key={n} on={pick === n} onClick={() => { setPick(n); setTyped(""); }}><span className="text-lg tabular-nums">${n}</span></Choice>)}
        </div>
        <label className="flex items-center gap-3 px-1 text-sm">
          <span className="shrink-0">Or your own amount</span>
          <span className="relative flex-1">
            <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
            <Input inputMode="numeric" maxLength={6} value={typed} aria-invalid={pick === null && !!typed && !amount}
              onChange={(e) => { const v = e.target.value; setTyped(v); setPick(v.trim() ? null : GIFT.first); }} className={cn("pl-7", pick === null && amount && "border-foreground")} />
          </span>
        </label>
        {pick === null && !!typed && !amount && <p role="alert" className="px-1 text-sm">Whole dollars, from ${GIFT.least} to ${count(GIFT.most)}.</p>}
      </div>

      {amount && <Brings dollars={amount} often={often} given={giving.given / 100} />}

      {giving.visitor ? (
        <div className="space-y-2">
          <Button asChild className="h-12 w-full text-base font-semibold"><Link {...signUpTo("/give")}>Sign up free to give</Link></Button>
          <p className="px-1 text-sm text-muted-foreground">Your bonus and your bigger chest need an account to live in.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <Tick on={may} set={(v) => { setMay(v); setWrong(null); }}>I'm 18 or older, or a parent or guardian said yes.</Tick>
          <Tick on={name} set={setName}>Show my name and this gift in the community feed.</Tick>
          {often === "weekly" && amount && (
            <p className="px-1 text-[0.95rem]"><strong>${count(amount)} today, then ${count(amount)} every {weekday(new Date())} until you stop.</strong> You can stop here at any time, with one tap.</p>
          )}
          {wrong && <p role="alert" className="px-1 text-sm text-destructive">{wrong}</p>}
          <Button type="submit" disabled={!amount || busy || (often === "weekly" && !!giving.weekly)} className="h-12 w-full text-base font-semibold">
            {busy ? <Loader2 className="animate-spin" /> : <Heart />} {amount ? `Give $${count(amount)}${often === "weekly" ? " every week" : ""}` : "Give"}
          </Button>
          {often === "weekly" && giving.weekly && <p className="px-1 text-sm">You already have a weekly gift. Stop that one first to change it.</p>}
        </div>
      )}
      <p className="px-1 text-sm text-muted-foreground">
        You pay on Stripe's page, tax included, and we never see your card. Your statement says LINK.COM* PRISM CHESS. Shards work only in Prism Chess and aren't worth money.{" "}
        <Link to="/terms" hash="gifts" className="underline underline-offset-2">Refunds and terms</Link>
      </p>
    </form>
  );
}

/** What this gift would bring, before anything is paid. */
function Brings({ dollars: n, often, given }: { dollars: number; often: Often; given: number }) {
  const b = broughtBy(n, often, given), weekly = often === "weekly";
  return (
    <section aria-live="polite" className="prism-panel divide-y rounded-xl border">
      <Line picture={sharedChest} got={`+${count(b.everybody)} shards for everybody`}>That's {count(drawings(b.everybody))} drawings{weekly && ", every week"}.</Line>
      <Line picture={CHEST_PICTURES[b.chest.id]} got={b.grows ? `Your chest becomes a ${b.chest.name.toLowerCase()}` : "Your chest fills up right away"}>
        {b.grows ? `It fills up right away, and holds ${b.chest.holds} shards every day from now on.` : `It holds ${b.chest.holds} shards every day.`}
      </Line>
      <Line picture={CHEST_PICTURES[b.chest.id]} got={`+${count(b.bonus)} bonus shards for you`}>
        {weekly ? `Then ${count(broughtBy(n, "weekly", given, false).bonus)} every week. ` : ""}They stay until you use them.
      </Line>
      {!given && <Line picture={lightKeeper} got="The Light keeper badge">For your first gift.</Line>}
    </section>
  );
}

const Line = ({ picture, got, children }: { picture: string; got: string; children: ReactNode }) => (
  <div className="flex items-center gap-3 px-4 py-2.5">
    <img src={picture} alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
    <p className="min-w-0 flex-1 text-sm tabular-nums"><b className="block text-[0.95rem] font-semibold">{got}</b>{children}</p>
  </div>
);

const Choice = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    className={cn("min-h-12 cursor-pointer rounded-lg border px-1 py-1.5 text-center text-sm font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "border-foreground bg-secondary text-secondary-foreground" : "prism-panel text-foreground/80 hover:border-foreground/50 hover:text-foreground")}>
    {children}
  </button>
);

const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-1 text-[0.95rem]">
    <Checkbox checked={on} onCheckedChange={(v) => set(v === true)} className="h-5 w-5" /><span>{children}</span>
  </label>
);

function WeeklyGift({ giving, onStopped }: { giving: Giving; onStopped: () => void }) {
  const stop = useServerFn(stopGiving);
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const w = giving.weekly!;
  const go = async () => {
    setBusy(true);
    const ok = await stop({}).then((r) => r.ok, () => false);
    setBusy(false);
    if (!ok) { toast.error("That didn't work. Try again in a moment."); return; }
    toast("Your weekly gift has stopped. Thank you for every week of it."); onStopped();
  };
  return (
    <section className="prism-panel space-y-3 rounded-xl border p-4">
      <p className="text-[0.95rem]">
        <b className="block font-semibold">You give {dollars(w.cents)} every week</b>
        {w.state === "failing" ? "Your last payment didn't go through. Stripe tries again for a few days. To use another card, stop this one and start again."
          : w.next_at ? `The next one is on ${day(w.next_at)}.` : ""}
      </p>
      {sure ? (
        <div className="space-y-2">
          <p className="text-sm">Nothing more is charged. Your chest and your shards stay.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={busy} onClick={() => setSure(false)}>Keep it</Button>
            <Button variant="outline" disabled={busy} onClick={() => void go()}>{busy && <Loader2 className="animate-spin" />} Stop it</Button>
          </div>
        </div>
      ) : <Button variant="outline" className="w-full" onClick={() => setSure(true)}>Stop my weekly gift</Button>}
    </section>
  );
}

/** Giving without money: shards of their own that stay until they're used. */
function PutBack({ chest, onPut }: { chest: Chest; onPut: (c: Chest) => void }) {
  const put = useServerFn(putInCommunityChest);
  const [n, setN] = useState(""), [busy, setBusy] = useState(false);
  const many = /^\d{1,7}$/.test(n.trim()) ? Math.min(+n, chest.extra) : 0;
  const go = async () => {
    setBusy(true);
    try {
      const c = await put({ data: { shards: many } });
      if (c) { onPut(c); setN(""); toast(`${count(c.put)} shards are in the community chest. Thank you!`); }
    } catch { toast.error("That didn't work. Try again in a moment."); }
    setBusy(false);
  };
  return (
    <section className="prism-panel space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-3">
        <img src={chestPicture(chest.size)} alt="" width={44} height={44} className="h-11 w-11 shrink-0" />
        <p className="text-[0.95rem]"><b className="block font-semibold">Or give shards you have</b>You have {count(chest.extra)} extra shards.</p>
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (many && !busy) void go(); }}>
        <Input inputMode="numeric" aria-label="How many shards" placeholder="How many" value={n} onChange={(e) => setN(e.target.value)} className="min-w-0 flex-1" />
        <Button type="button" variant="ghost" onClick={() => setN(String(chest.extra))}>All</Button>
        <Button type="submit" variant="outline" disabled={!many || busy}>{busy && <Loader2 className="animate-spin" />} Give them</Button>
      </form>
    </section>
  );
}

// ── After ──────────────────────────────────────────────────────────────

const EVERY = 2000, UNTIL = 60_000;

function ThankYou({ id }: { id: string }) {
  const look = useServerFn(giftThanks), choose = useServerFn(chooseBonus);
  const [gift, setGift] = useState<Thanks | null>(null);
  const [late, setLate] = useState(false);
  const [chose, setChose] = useState<null | { all: boolean; put: number }>(null);
  const [busy, setBusy] = useState(false);
  const began = useRef(Date.now());

  // The payment service tells us a moment after they paid.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined, here = true;
    const again = async () => {
      const found = await look({ data: { id } }).catch(() => null);
      if (!here) return;
      if (found) { setGift(found); return; }
      if (Date.now() - began.current > UNTIL) setLate(true);
      else timer = setTimeout(() => void again(), EVERY);
    };
    void again();
    return () => { here = false; clearTimeout(timer); };
  }, [id, look]);

  if (!gift) {
    return late ? (
      <div className="space-y-4 py-10 text-center">
        <img src={sharedChest} alt="" width={140} height={140} className="mx-auto h-36 w-36" />
        <p className="mx-auto max-w-sm text-[0.95rem]">Your gift isn't here yet. If you paid, it comes into your chest by itself, so you don't need to wait or pay again.</p>
        <Button asChild variant="outline"><Link to="/help" hash="contact">Something's wrong</Link></Button>
      </div>
    ) : <div className="py-10"><Waiting>Your gift is on its way into the chest.</Waiting></div>;
  }

  const go = async (all: boolean) => {
    setBusy(true);
    try { const c = await choose({ data: { id, all } }); setChose({ all, put: c.put }); }
    catch { toast.error("That didn't work. Try again in a moment."); }
    setBusy(false);
  };
  return (
    <div className="space-y-5">
      <section className="space-y-2 pt-2 text-center">
        <img src={sharedChest} alt="" width={168} height={168} className="mx-auto h-42 w-42" />
        <h2 className="font-display text-2xl font-bold">Thank you!</h2>
        <p className="text-[0.95rem]"><strong>+{count(gift.shards)} shards</strong> for everybody. That's {count(drawings(gift.shards))} drawings.</p>
      </section>
      <section className="prism-panel divide-y rounded-xl border">
        <Line picture={CHEST_PICTURES[gift.chest]} got={gift.grew ? `You have a ${gift.chest} chest now` : "Your chest is full"}>It holds {gift.holds} shards every day.</Line>
        <Line picture={lightKeeper} got="You're a Light keeper">The badge is on your page.</Line>
      </section>
      {chose || gift.chose ? (
        <p role="status" className="px-1 text-center text-[0.95rem]">
          {chose?.all ? `Your ${count(chose.put)} bonus shards are in the community chest too.` : `Your ${count(gift.bonus)} bonus shards are in your chest. They stay until you use them.`}
        </p>
      ) : (
        <section className="space-y-3">
          <p className="text-center text-[0.95rem]">You also got <strong className="tabular-nums">{count(gift.bonus)} bonus shards</strong>. What would you like to do with them?</p>
          <div className="grid gap-2 min-[400px]:grid-cols-2">
            <Button className="h-12 text-base" disabled={busy} onClick={() => void go(false)}>Keep my bonus</Button>
            <Button variant="outline" className="h-12 text-base" disabled={busy} onClick={() => void go(true)}>Give it to everybody</Button>
          </div>
        </section>
      )}
      {gift.weekly && <p className="px-1 text-center text-sm text-muted-foreground">You can stop your weekly gift at any time, on the <Link to="/give" className="underline underline-offset-2">community chest page</Link>.</p>}
      {(chose || gift.chose) && <Button asChild variant="outline" className="w-full"><Link to="/create">Make something</Link></Button>}
    </div>
  );
}

const Waiting = ({ children }: { children?: ReactNode }) => (
  <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{children ?? "One moment"}</p>
);
