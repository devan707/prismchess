import type { MouseEvent } from "react";
import { useRouter } from "@tanstack/react-router";
import { messageParts } from "@/lib/message-links";

const LINK = "underline underline-offset-2 hover:no-underline";

/** A private message, with its web links to tap. A page of the game opens
 *  right here, any other address in a new tab, and nothing is loaded before. */
export function MessageText({ body }: { body: string }) {
  const router = useRouter();
  const open = (path: string) => (e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.history.push(path);
  };
  return (
    <>
      {messageParts(body).map((p, i) =>
        p.kind === "text" ? p.text
          : p.path ? <a key={i} href={p.path} onClick={open(p.path)} className={LINK}>{p.text}</a>
          : <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow ugc" className={LINK}>{p.text}</a>,
      )}
    </>
  );
}
