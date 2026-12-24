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
