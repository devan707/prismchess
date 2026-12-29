import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import woodChest from "@/quests/frame/img/chest-easy.webp";
import { ChevronRight } from "@/components/icons";
import { Bar } from "@/components/levels/Bar";
import { rewardShards } from "@/components/levels/reward";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { communityChest, openChest } from "@/lib/chest.functions";
import { supabase } from "@/integrations/supabase/client";
import { signUpTo } from "@/lib/redirect-after-auth";
import { count, inChest, RAID_SHARDS, SHARDS, type Chest } from "@/lib/shards";

/** Everything on the page that shows the chest, so that they all change together. */
const showing = new Set<(c: Chest | null) => void>();
const setChest = (c: Chest | null) => showing.forEach((set) => set(c));

/** One look at a time, however many places on the page show it. */
let looking: Promise<Chest | null | undefined> | null = null;

/** The player's chest, and whether there's no account to have one. Both null while it isn't known. */
export function useChest() {
  const open = useServerFn(openChest);
  const [chest, set] = useState<Chest | null>(null);
  useEffect(() => { showing.add(set); return () => { showing.delete(set); }; }, []);
  const [guest, setGuest] = useState<boolean | null>(null);
  const look = useCallback(async () => {
    try {
      // The session on this device, so a lost connection doesn't make a player look like a visitor.
      const { data } = await supabase.auth.getSession(), account = !!data.session && !data.session.user.is_anonymous;
      setGuest(!account);
      if (!account) return;
      await (looking ??= open({ data: {} }).then((mine) => {
        setChest(mine);
        if (mine) rewardShards(mine);
        return mine;
      }).finally(() => { looking = null; }));
    } catch { /* the count just isn't shown */ }
  }, [open]);
  useEffect(() => {
    void look();
    // Left open overnight, it's full again when they come back to it.
    const back = () => { if (document.visibilityState === "visible") void look(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [look]);
  return { chest, setChest, guest, look };
}

/** The chest for the top bar of a page where things are made, so they always see what they have. */
export function MyChest() {
  const { chest, guest, look } = useChest();
  return (chest || guest) && <ChestButton chest={chest} onLook={() => void look()} />;
}

/** How many shards are left, in the page's top bar. A tap opens the chest. */
export function ChestButton({ chest, onLook }: { chest: Chest | null; onLook: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={chest ? `Your chest: ${count(inChest(chest))} shards` : "The community chest"}
        onClick={() => { setOpen(true); onLook(); }}
        className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold tabular-nums text-maker-word focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img src={woodChest} alt="" width={30} height={30} className="h-[1.875rem] w-[1.875rem]" /> {chest && count(inChest(chest))}
      </button>
      {open && <ChestSheet chest={chest} onClose={() => setOpen(false)} />}
    </>
  );
}

function ChestSheet({ chest, onClose }: { chest: Chest | null; onClose: () => void }) {
  useBackCloses(true, onClose);
  const look = useServerFn(communityChest);
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => { if (!chest) look({}).then(setSeen).catch(() => {}); }, [chest, look]);
  const all = chest?.community ?? seen;
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }} className="mx-auto max-h-[90dvh] max-w-lg space-y-4 overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3.5">
          <img src={woodChest} alt="" width={88} height={88} className="h-[5.5rem] w-[5.5rem] shrink-0" />
          <div className="min-w-0 flex-1">
            <SheetTitle className="font-display text-xl font-bold">{chest ? "Your chest" : "The community chest"}</SheetTitle>
            {chest ? (
              <>
                <p className="text-[0.95rem] tabular-nums"><strong>{count(chest.daily)}</strong> of {count(chest.size)} shards for today</p>
                <Bar part={chest.daily / chest.size} label="Shards for today" className="mt-1.5" />
              </>
            ) : <p className="text-[0.95rem] tabular-nums">{all === null ? "Shards of light" : <><strong>{count(all)}</strong> shards in it now</>}</p>}
          </div>
        </div>
        {chest && chest.extra > 0 && <p className="text-[0.95rem] tabular-nums"><strong>+ {count(chest.extra)}</strong> extra shards. They stay until you use them.</p>}
        <SheetDescription className="text-[0.95rem] text-foreground/85">
          Shards pay for what the AI makes for you. Building by hand is always free. {!chest ? "Everybody's chest fills up from this one, and it's filled up again every Monday."
            : all === 0 ? "The community chest is empty, so nothing fills up until Monday."
            : "Your chest fills back up every day."}
        </SheetDescription>

        {chest && (
          <dl className="divide-y rounded-lg border px-3.5 text-[0.95rem]">
            <Row name="Ask the Wizard" n={SHARDS.ask} />
            <Row name="Have a picture drawn" n={SHARDS.drawing} />
            <Link to="/points" search={{ show: "shards" }} className="flex min-h-11 items-center justify-between gap-3 text-[0.95rem] font-medium underline-offset-4 hover:underline">All prices, and how to get more <ChevronRight className="h-4 w-4" aria-hidden /></Link>
          </dl>
        )}
        {chest && all !== 0 && <p className="text-[0.95rem] tabular-nums text-foreground/85">There are <strong className="text-foreground">{count(chest.community)}</strong> shards in the community chest. Everybody's chest fills up from it, and it's filled up again every Monday.</p>}
        {chest ? (
          <div className="space-y-2">
            <h3 className="font-sans text-sm font-semibold tracking-normal">Win extra shards in Dungeon Raid</h3>
            <p className="text-sm tabular-nums text-muted-foreground">{RAID_SHARDS.map((r) => `${r.level} ${r.shards}`).join(", ")}. Once for each level.</p>
            <Button asChild variant="outline" className="h-11 w-full"><Link to={"/quests/dungeon-raid" as never}>Play Dungeon Raid</Link></Button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[0.95rem]">With a free account you get a chest of your own: {SHARDS.chest} shards, every day.</p>
            <Button asChild className="h-12 w-full text-base font-semibold"><Link {...signUpTo()}>Sign up free</Link></Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

const Row = ({ name, n }: { name: string; n: number }) => (
  <div className="flex items-center justify-between gap-3 py-2.5"><dt>{name}</dt><dd className="font-semibold tabular-nums">{n} shards</dd></div>
);
