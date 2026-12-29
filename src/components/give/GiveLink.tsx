import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Heart } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Giving } from "@/lib/gifts";
import { giving } from "@/lib/gifts.functions";

/** Whether giving is open, asked once for each account on this page. */
let asked: { who: string | null; answer: Promise<Giving> } | null = null;

/** What's known about giving for whoever is here. Null until then, and when it can't be found out. */
export function useGiving() {
  const ask = useServerFn(giving);
  const [state, setState] = useState<Giving | null>(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let here = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession(), who = data.session?.user.id ?? null;
        if (!asked || asked.who !== who || again) asked = { who, answer: ask({}) };
        const answer = await asked.answer;
        if (here) setState(answer);
      } catch { asked = null; }
    })();
    return () => { here = false; };
  }, [ask, again]);
  return { giving: state, look: () => setAgain((n) => n + 1) };
}

/** The button to the give page, wherever the community chest shows. Nothing while giving isn't open. */
export function GiveLink({ children = "Give to the community chest", ...props }: ButtonProps) {
  const { giving: g } = useGiving();
  if (!g?.on) return null;
  return <Button asChild {...props}><Link to="/give"><Heart /> {children}</Link></Button>;
}
