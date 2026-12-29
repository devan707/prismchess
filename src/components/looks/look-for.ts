import type { PieceLook } from "@/looks/types";
import { CHOICES } from "./LookPicker";

/** A look from the gallery that fits what it's called. */
export function lookFor(name: string | undefined): PieceLook | undefined {
  if (!name) return undefined;
  const words = name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2).map((w) => w.replace(/s$/, ""));
  const all = CHOICES.map((c) => ({ c, has: c.name.toLowerCase().split(/[^a-z]+/).map((w) => w.replace(/s$/, "")) }));
  const whole = all.find((x) => x.c.name.toLowerCase() === name.toLowerCase());
  // The last word says what it is: a fire spider is a spider.
  return (whole ?? words.reverse().map((w) => all.find((x) => x.has.includes(w))).find(Boolean))?.c.look;
}
