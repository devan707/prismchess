import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { signInTo, signUpTo } from "@/lib/redirect-after-auth";
import { count, helpNotNow, inChest } from "@/lib/shards";
import { MoreShards } from "@/components/levels/MoreShards";
import { AccountSheet } from "./AccountSheet";
import { useChest } from "./Chest";

/** Something the AI does for a few shards: what it takes, said before the tap, and an account for
 *  who doesn't have one. `line` says what they get with it. */
export function usePaid(price: number, line: string) {
  const navigate = useNavigate();
  const { chest, setChest, guest } = useChest();
  const [gate, setGate] = useState(false);
  const short = !!chest && inChest(chest) < price;
  return {
    guest,
    /** Not enough left for it today. */
    short,
    /** Under the button. */
    note: guest ? "With a free account." : !chest ? "" : short ? helpNotNow(price, chest) : `Takes ${price} of your ${count(inChest(chest))} shards.`,
    /** False when they're asked for an account first. */
    begin: () => { if (guest) setGate(true); return !guest; },
    setChest,
    /** With not enough left, how to get more. Goes right under the note. */
    more: short && <MoreShards chest={chest} className="mt-2" />,
    sheet: gate && <AccountSheet line={line} onClose={() => setGate(false)} onGo={(how) => void navigate(how === "new" ? signUpTo() : signInTo())} />,
  };
}
