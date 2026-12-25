import { Link } from "@tanstack/react-router";

/** The one quiet way to the rules. Opens in a new tab, so nobody loses what they
 *  were writing or the picture they were lining up. */
export function HouseRulesLink() {
  return (
    <Link to="/house-rules" target="_blank" rel="noreferrer" className="underline hover:text-foreground">
      House rules
    </Link>
  );
}
