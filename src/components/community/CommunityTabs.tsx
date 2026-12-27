import { Link } from "@tanstack/react-router";

/** The four parts of Community. Pieces and the forum have pages of their own. */
export function CommunityTabs({ at }: { at: "feed" | "games" }) {
  const tab = (on: boolean) => ({ className: "pick px-1", activeOptions: { exact: true, includeSearch: true }, "aria-current": on ? ("page" as const) : undefined });
  return (
    <nav aria-label="Community" className="mb-5 grid grid-cols-4 gap-1.5 lg:max-w-2xl">
      <Link to="/discover" {...tab(at === "feed")}>Feed</Link>
      <Link to="/discover" search={{ show: "games" }} {...tab(at === "games")}>Games</Link>
      <Link to="/pieces" {...tab(false)}>Pieces</Link>
      <Link to="/forum" {...tab(false)}>Forum</Link>
    </nav>
  );
}
