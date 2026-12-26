import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { BadgeSheet, type OpenBadge } from "@/components/badges/BadgeSheet";
import { ChevronRight } from "@/components/icons";
import { badgePage, badgesOf } from "@/lib/badges";

/** On a player's page. Your own shows the newest four and the way to the rest. Someone else's
 *  shows every badge they have, and nothing at all without any. */
export function BadgeShelf({ ids, isSelf }: { ids: readonly string[]; isSelf: boolean }) {
  const [open, setOpen] = useState<OpenBadge | null>(null);
  const all = badgesOf(ids).reverse();
  if (!all.length && !isSelf) return null;
  const shown = isSelf ? all.slice(0, 4) : all;
  return (
    <section>
      <div className="mb-2 flex min-h-9 items-center justify-between gap-2">
        <h2 className="title-section">Badges</h2>
        {isSelf && <Link to="/badges" className="inline-flex min-h-11 items-center gap-1 pl-3 text-sm font-medium hover:underline">See all {badgePage(ids).length} <ChevronRight className="h-4 w-4" aria-hidden /></Link>}
      </div>
      <div className="prism-panel rounded-xl border p-3">
        {shown.length > 0 && (
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {shown.map((badge) => (
              <li key={badge.id}>
                <button type="button" aria-label={`${badge.name}, ${badge.line}`} onClick={() => setOpen({ badge, have: true, theirs: !isSelf })} className="block w-full cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <BadgePicture badge={badge} className="mx-auto h-auto w-full max-w-20" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {isSelf && (
          <p className={`text-sm text-muted-foreground ${all.length ? "mt-3" : ""}`}>
            {all.length === 0 ? "None yet. Finish a game to get your first." : all.length > 4 ? `${all.length} earned. These are your newest.` : `${all.length} earned.`}
          </p>
        )}
      </div>
      <BadgeSheet open={open} onClose={() => setOpen(null)} />
    </section>
  );
}
