import { Fragment, type ReactNode } from "react";
import { readPictures } from "@/lib/updates";

/** Turns **bold** into bold. Everything else stays plain text. */
function inline(text: string): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}

/** A post's text with paragraphs, "- " lists and bold, then its pictures. */
export function PostBody({ body, pictures }: { body: string; pictures?: unknown }) {
  const pics = readPictures(pictures);
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {body.trim().split(/\n{2,}/).map((block, i) => {
        const lines = block.split("\n");
        const start = lines.findIndex((l) => /^[-•] /.test(l));
        if (start >= 0 && lines.slice(start).every((l) => /^[-•] /.test(l))) {
          return (
            <div key={i}>
              {start > 0 && <p className="mb-1 whitespace-pre-wrap">{inline(lines.slice(0, start).join("\n"))}</p>}
              <ul className="list-disc space-y-1 pl-5">
                {lines.slice(start).map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}
              </ul>
            </div>
          );
        }
        return <p key={i} className="whitespace-pre-wrap break-words">{inline(block)}</p>;
      })}
      {pics.length > 0 && (
        <div className={pics.length > 1 ? "grid gap-2 sm:grid-cols-2" : ""}>
          {pics.map((p) => (
            <figure key={p.src}>
              <img src={p.src} alt={p.alt} loading="lazy" className="w-full rounded-lg border" />
              <figcaption className="mt-1 text-xs text-muted-foreground">{p.alt}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
