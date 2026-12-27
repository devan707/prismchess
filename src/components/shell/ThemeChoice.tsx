import { Moon, Sun } from "@/components/icons";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

const THEMES: { id: Theme; name: string; icon: typeof Moon }[] = [
  { id: "dark", name: "Dark", icon: Moon },
  { id: "light", name: "Light", icon: Sun },
];

/** Dark or light, for the whole game on this device. */
export function ThemeChoice() {
  const theme = useTheme();
  return (
    <div role="radiogroup" aria-label="Background" className="grid grid-cols-2 gap-2">
      {THEMES.map(({ id, name, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={theme === id}
          onClick={() => setTheme(id)}
          className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            theme === id ? "prism-edge" : "hover:border-foreground/40"
          }`}
        >
          <Icon className="h-4 w-4" /> {name}
        </button>
      ))}
    </div>
  );
}

/** The same choice as one button, for the top bar: the sun turns the light on, the moon turns it off.
 *  Both icons are drawn and the page picks one, so a light page never starts with the wrong icon. */
export function ThemeSwitch() {
  const other: Theme = useTheme() === "light" ? "dark" : "light";
  const name = `Switch to ${other} mode`;
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      onClick={() => setTheme(other)}
      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sun className="h-5 w-5 [:root.light_&]:hidden" />
      <Moon className="hidden h-5 w-5 [:root.light_&]:block" />
    </button>
  );
}
