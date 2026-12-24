#!/usr/bin/env python3
"""Turn the drawn icons (24 x 24 SVG files) into src/components/icons.tsx.

  python3 scripts/bake-icons.py <folder of SVGs>

NAMES says which drawing stands for which icon name in the code. A name that
isn't drawn yet comes from lucide-react, at the same line weight.
"""
import json, pathlib, re, sys

NAMES = {
    "home": "Home", "play-online": "Swords", "create": "Hammer", "discover": "Compass", "more": "Menu",
    "bell": "Bell", "bell-off": "BellOff", "play": "Play", "undo": "Undo", "flip-board": "FlipVertical2",
    "hint": "Lightbulb", "resign": "Flag", "sound-on": "Volume2", "sound-off": "VolumeX",
    "settings": "Settings2", "share": "Share2", "heart": "Heart",
    "comments": "MessageSquare MessageCircle MessagesSquare", "back": "ArrowLeft", "close": "X",
    "check": "Check", "plus": "Plus PlusCircle", "chevron-right": "ChevronRight ChevronRightIcon",
    "chevron-left": "ChevronLeft ChevronLeftIcon", "chevron-down": "ChevronDown ChevronDownIcon",
    "first-move": "ChevronsLeft", "last-move": "ChevronsRight", "delete": "Trash2", "edit": "Pencil",
    "copy": "Copy", "save": "Save", "upload": "Upload", "link": "Link", "external-link": "ExternalLink",
    "send": "Send", "pin": "Pin", "mail": "Mail", "info": "Info", "eye": "Eye", "eye-off": "EyeOff",
    "magic": "Wand2", "sparkles": "Sparkles", "player": "User", "players": "Users",
    "add-friend": "UserPlus", "computer": "Bot Brain", "shield": "Shield", "crown": "Crown",
    "trophy": "Trophy", "star": "Star", "lightning": "Zap", "clock": "Clock", "hourglass": "Hourglass",
    "history": "History", "refresh": "RefreshCw", "restart": "RotateCcw", "shuffle": "Shuffle",
    "book": "BookOpen", "move-list": "ScrollText", "log-in": "LogIn", "log-out": "LogOut DoorOpen",
    "eraser": "Eraser", "draw-offer": "Handshake", "board": "Gamepad2", "search": "Search",
    "paint": "Palette",
}
OUT = pathlib.Path("src/components/icons.tsx")


def short(d):
    return re.sub(r"-?\d+\.\d+", lambda m: f"{float(m[0]):g}", d)


def parts(svg):
    """'M…' is a line, 'o x y r' a circle, and '!' in front means filled in."""
    out = []
    for tag, attrs in re.findall(r"<(path|circle)\b([^>]*?)/?>", svg):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', attrs))
        s = short(a["d"]) if tag == "path" else "o " + " ".join(short(a[k]) for k in ("cx", "cy", "r"))
        out.append(("!" if a.get("fill", "none") != "none" else "") + s)
    return out


def main(src):
    src = pathlib.Path(src)
    drawn, lines = set(), []
    for file, names in NAMES.items():
        first, *rest = names.split()
        svg = re.sub(r"<metadata>.*?</metadata>", "", (src / f"{file}.svg").read_text(), flags=re.S)
        lines.append(f"export const {first} = /* @__PURE__ */ icon({json.dumps(first)}, {json.dumps(parts(svg))});")
        lines += [f"export const {n} = {first};" for n in rest]
        drawn |= {first, *rest}
    used = set()
    for f in pathlib.Path("src").rglob("*.tsx"):
        for block in re.findall(r'import \{([^}]*)\} from "(?:lucide-react|@/components/icons)"', f.read_text()):
            used |= {re.sub(r"^type\s+", "", n.strip()).split(" as ")[0] for n in block.split(",") if n.strip()}
    rest = sorted(used - drawn - {"LucideIcon", "LucideProps"})
    OUT.write_text(HEAD.replace("REST", ", ".join(rest)) + "\n".join(lines) + "\n")
    print(f"{OUT}: {len(drawn)} drawn, {len(rest)} from lucide: {', '.join(rest)}")


HEAD = """// Made by scripts/bake-icons.py from the drawn icons. Change the drawings or the
// names there, then run it again.
import { forwardRef } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";

export type { LucideIcon, LucideProps };
// Not drawn yet.
export { REST } from "lucide-react";

function icon(name: string, parts: string[]): LucideIcon {
  const Icon = forwardRef<SVGSVGElement, LucideProps>(
    ({ size = 24, className = "", strokeWidth = 1.75, absoluteStrokeWidth: _, children, ...props }, ref) => (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`lucide ${className}`}
        aria-hidden={props["aria-label"] || props.role ? undefined : true}
        {...props}
      >
        {parts.map((part, i) => {
          const filled = part[0] === "!" ? { fill: "currentColor", stroke: "none" } : undefined;
          const d = filled ? part.slice(1) : part;
          if (d[0] !== "o") return <path key={i} d={d} {...filled} />;
          const [, cx, cy, r] = d.split(" ");
          return <circle key={i} cx={cx} cy={cy} r={r} {...filled} />;
        })}
        {children}
      </svg>
    ),
  );
  Icon.displayName = name;
  return Icon;
}

"""

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
