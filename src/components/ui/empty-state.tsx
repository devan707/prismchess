import type { ReactNode } from "react";
import friends from "@/assets/empty/friends.webp";
import games from "@/assets/empty/games.webp";
import lost from "@/assets/empty/lost.webp";
import messages from "@/assets/empty/messages.webp";
import nothing from "@/assets/empty/nothing.webp";
import offline from "@/assets/empty/offline.webp";
import pieces from "@/assets/empty/pieces.webp";

const ART = { friends, games, lost, messages, nothing, offline, pieces };

/** What a page shows when there is nothing on it yet, or it couldn't load:
 *  a picture, a title, one line, and the button that fixes it. */
export function EmptyState({ art, title, line, children }: { art?: keyof typeof ART; title: string; line?: ReactNode; children?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center px-4 py-6 text-center">
      {art && <img src={ART[art]} alt="" width={480} height={320} className="mb-3 h-auto w-56 max-w-full" />}
      <p className="title-card">{title}</p>
      {line && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{line}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
