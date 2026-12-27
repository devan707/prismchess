import { useId } from "react";

const LINE = "#0b3d2e";

/** The wrapped present. `open` lifts the lid and lets the light out, once. */
export function PresentBox({ open, className }: { open: boolean; className?: string }) {
  const id = useId();
  const at = (name: string) => `url(#${id}${name})`;
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className} data-open={open || undefined}>
      <defs>
        <linearGradient id={`${id}box`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dfe6" /><stop offset=".35" stopColor="#f3f5f9" /><stop offset=".7" stopColor="#dcdcf3" /><stop offset="1" stopColor="#c4ded8" />
        </linearGradient>
        <radialGradient id={`${id}light`}>
          <stop offset="0" stopColor="#fffbe9" /><stop offset=".35" stopColor="#ffe7c2" stopOpacity=".75" /><stop offset="1" stopColor="#d9c9f5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="present-light" cx="60" cy="54" r="52" fill={at("light")} />
      <g className="present-body" stroke={LINE} strokeWidth="3.5" strokeLinejoin="round">
        <path d="M22 54h76v48a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6Z" fill={at("box")} />
        <path d="M52 54h16v54H52Z" fill="#b4262f" />
      </g>
      <g className="present-lid" stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <rect x="15" y="36" width="90" height="20" rx="5" fill={at("box")} />
        <path d="M51 36h18v20H51Z" fill="#b4262f" />
        <path d="M60 35C46 10 22 10 22 23c0 10 20 14 38 12Z" fill="#b4262f" />
        <path d="M60 35c14-25 38-25 38-12 0 10-20 14-38 12Z" fill="#b4262f" />
        <path d="M35 23c8 0 15 4 20 9M85 23c-8 0-15 4-20 9" fill="none" stroke="#7d1520" strokeWidth="3" />
        <circle cx="60" cy="33" r="6.5" fill="#d9a441" />
      </g>
    </svg>
  );
}
