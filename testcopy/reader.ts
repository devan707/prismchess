// Test copy only: the Wizard's stand-in. The game's own plain reader, answering in the shape the real one does.
import { ideaFor } from "../src/game/ideas";
import { readWish } from "../src/game/wish";

export default function read(prompt: string): string | null {
  const text = JSON.parse(/The player's wish: (".*")$/s.exec(prompt)?.[1] ?? '""') as string;
  const now = /^The piece now: (\{.*\})$/m.exec(prompt)?.[1];
  const idea = now ? undefined : ideaFor(text);
  const spell = idea ? { name: idea.name, structure: !!idea.structure, lines: idea.lines } : readWish(text, now ? JSON.parse(now) : undefined);
  if (spell) return JSON.stringify(spell);
  // The real one understands more. Here a wish the plain reader can't follow becomes a simple jumper with its name.
  const last = text.toLowerCase().split(/\b(?:that|who|which|with|and)\b/)[0].match(/[a-z]{3,}/g)?.pop();
  return last && !now ? JSON.stringify({ name: last[0].toUpperCase() + last.slice(1), structure: false, lines: [{ k: "own", v: { far: "2", dir: "all", jump: "yes" } }] }) : null;
}
