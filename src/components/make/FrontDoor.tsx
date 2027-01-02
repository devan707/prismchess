import type { ReactNode } from "react";
import faceUrl from "@/assets/wizard/face.webp";

/** One of the things to make on Create: what it is, the two ways to make it, and everything it can start from. */
export function FrontDoor({ id, art, title, line, build, wizard, children }: { id: string; art: ReactNode; title: string; line: string; build: ReactNode; wizard: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="prism-panel min-w-0 overflow-hidden rounded-xl border p-3 sm:p-4">
      <div className="flex items-center gap-3">
        {art}
        <div className="min-w-0">
          <h2 id={id} className="font-display text-xl font-bold leading-tight">{title}</h2>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{line}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">{build}{wizard}</div>
      {children}
    </section>
  );
}

/** What stands on the button that leads to him. */
export const AskWizard = () => <><img src={faceUrl} alt="" width={28} height={28} className="-ml-1 h-7 w-7 shrink-0 rounded-full object-cover" /> Ask the Wizard</>;
