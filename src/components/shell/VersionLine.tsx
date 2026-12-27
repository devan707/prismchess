import { Link } from "@tanstack/react-router";
import { UPDATES_CATEGORY } from "@/lib/updates";
import { releaseLine } from "@/lib/version";

/** Which release this is. A tap opens what changed. */
export function VersionLine() {
  return (
    <p className="text-center text-xs text-muted-foreground">
      <Link to="/forum" search={{ section: UPDATES_CATEGORY }} className="inline-flex min-h-11 items-center px-3 underline-offset-2 hover:underline">
        {releaseLine()}<span className="sr-only">. See what changed</span>
      </Link>
    </p>
  );
}
