import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import woodChest from "@/assets/badges/wood-chest.webp";
import { Bar } from "@/components/levels/Bar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { communityChest, openChest } from "@/lib/chest.functions";
import { getAccountUser } from "@/lib/guest";
import { signUpTo } from "@/lib/redirect-after-auth";
import { count, inChest, RAID_SHARDS, SHARDS, wonLine, type Chest } from "@/lib/shards";

/** The player's chest, and whether there's no account to have one. Both null while it isn't known. */
export function useChest() {
  const open = useServerFn(openChest);
  const [chest, setChest] = useState<Chest | null>(null);
  const [guest, setGuest] = useState<boolean | null>(null);
  const look = useCallback(async () => {
    try {
      const account = await getAccountUser();
      setGuest(!account);
      if (!account) return;
      const mine = await open({});
      setChest(mine);
      const news = mine && wonLine(mine.won);
      if (news) toast.message(news.title, { id: "won-shards", description: news.line });
    } catch { /* the count just isn't shown */ }
  }, [open]);
  useEffect(() => { void look(); }, [look]);
  return { chest, setChest, guest };
}

/** How many shards are left, in the page's top bar. A tap opens the chest. */
export function ChestButton({ chest }: { chest: Chest | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={chest ? `Your chest: ${count(inChest(chest))} shards` : "The community chest"}
        onClick={() => setOpen(true)}
        className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold tabular-nums text-maker-word focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img src={woodChest} alt="" width={26} height={26} className="h-[1.625rem] w-[1.625rem]" /> {chest && count(inChest(chest))}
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
  const full = chest && chest.daily >= chest.size;
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => e.preventDefault()} className="mx-auto max-h-[90dvh] max-w-lg space-y-4 overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3.5">
          <img src={woodChest} alt="" width={72} height={72} className="h-[4.5rem] w-[4.5rem] shrink-0" />
          <div className="min-w-0 flex-1">
            <SheetTitle className="font-display text-xl font-bold">{chest ? "Your chest" : "The community chest"}</SheetTitle>
            {chest ? (
              <>
                <p className="text-[0.95rem] tabular-nums"><strong>{count(chest.daily)}</strong> of {count(chest.size)} shards for today</p>
                <Bar part={chest.daily / chest.size} label="Shards for today" className="mt-1.5" />
              </>
            ) : <p className="text-[0.95rem] tabular-nums">{all === null ? "Shards of light for the Wizard" : <><strong>{count(all)}</strong> shards in it now</>}</p>}
          </div>
        </div>
        {chest && chest.extra > 0 && <p className="text-[0.95rem] tabular-nums"><strong>+ {count(chest.extra)}</strong> extra shards. They stay until you use them.</p>}
        <SheetDescription className="text-[0.95rem] text-foreground/85">
          {!chest ? "Shards pay for the Wizard's magic. Everybody's chest fills up from this one, and it's filled up again every Monday."
            : all === 0 ? "The community chest is empty, so nothing fills up until Monday."
            : `${full ? "It's full. What you use" : "It"} comes back tomorrow, out of the community chest.`}
        </SheetDescription>

        {chest && (
          <dl className="divide-y rounded-lg border px-3.5 text-[0.95rem]">
            <Row name="Ask the Wizard" n={`${SHARDS.ask}`} />
            <Row name="Have a picture drawn" n={`${SHARDS.drawing}`} />
            <Row name="In the community chest" n={count(chest.community)} line="Everybody's shards come from here." />
          </dl>
        )}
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

const Row = ({ name, n, line }: { name: string; n: string; line?: string }) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <dt>{name}{line && <span className="block text-sm text-muted-foreground">{line}</span>}</dt>
    <dd className="font-semibold tabular-nums">{n}</dd>
  </div>
);
