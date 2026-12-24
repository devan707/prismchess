import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "@/components/icons";

const look = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 text-sm font-medium text-primary";

/** Back to the Play page, or one step back on the same page. */
export function BackLink({ onClick }: { onClick?: () => void }) {
  const inner = <><ArrowLeft aria-hidden className="h-4 w-4" /> Back</>;
  return onClick
    ? <button type="button" onClick={onClick} className={look}>{inner}</button>
    : <Link to="/lobby" className={look}>{inner}</Link>;
}
