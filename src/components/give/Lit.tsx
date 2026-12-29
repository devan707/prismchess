import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { supabase } from "@/integrations/supabase/client";
import type { Light } from "@/lib/gifts";
import { lights } from "@/lib/gifts.functions";
import { cn } from "@/lib/utils";

/** Whose picture is lit, asked once for each account on this page. */
let asked: { who: string; answer: Promise<Record<string, Light>> } | null = null;

/** How brightly this player's picture is lit, for what they gave to everybody. */
export function useLight(name: string | null | undefined): Light {
  const ask = useServerFn(lights);
  const [light, setLight] = useState<Light>(0);
  useEffect(() => {
    let here = true;
    setLight(0);
    if (name) void (async () => {
      try {
        const { data } = await supabase.auth.getSession(), user = data.session?.user;
        if (!user || user.is_anonymous) return;
        if (asked?.who !== user.id) asked = { who: user.id, answer: ask({}) };
        const lit = await asked.answer;
        if (here) setLight(Object.hasOwn(lit, name) ? lit[name] : 0);
      } catch { asked = null; }
    })();
    return () => { here = false; };
  }, [ask, name]);
  return light;
}

/** After a gift the pictures are asked for again. */
export const lookAgain = () => { asked = null; };

/** A player's round picture, with their light around it. The size goes in `className`, and what's in the
 *  circle is cut to it, but the light isn't. */
export function LitFace({ name, light, className, children }: { name?: string | null; light?: Light; className?: string; children: ReactNode }) {
  const theirs = useLight(light === undefined ? name : null);
  return (
    <span aria-hidden data-light={(light ?? theirs) || undefined} className={cn("flex shrink-0 rounded-full", className)}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-muted">{children}</span>
    </span>
  );
}

/** Beside a maker's name on their game or piece, where pictures don't show: theirs, once it's lit. */
export function LitMaker({ author }: { author: { username: string; avatar?: string | null } }) {
  const light = useLight(author.username);
  return light ? <LitFace light={light} className="mr-1.5 inline-flex h-6 w-6 align-middle text-xs"><AvatarFace avatar={author.avatar} name={author.username} /></LitFace> : null;
}
