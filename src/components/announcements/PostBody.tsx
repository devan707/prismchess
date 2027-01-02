import { stageIn } from "@/lib/stage-post";
import { StagePost } from "@/components/community/StagePost";
import { Fragment, type ReactNode } from "react";
import { MessageText } from "@/components/social/MessageText";
import { PostVideoPlayer } from "@/components/community/PostMedia";
import { videoIn } from "@/lib/post-media";
import { readPictures } from "@/lib/updates";
import { LooksStripLater } from "@/components/looks/LooksStripLater";
import { looksIn } from "@/looks/strip";

/** Turns **bold** into bold, and web links into ones to tap where `links` says so. Everything else stays plain text. */
function inline(text: string, links: boolean): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => {
    const words = links ? <MessageText body={part} /> : part;
    return i % 2 ? <strong key={i}>{words}</strong> : <Fragment key={i}>{words}</Fragment>;
  });
}

/** A post's text with paragraphs, "- " lists and bold, then its pictures.
 *  `links` is only for the team's own updates. What players post stays plain. */
export function PostBody({ body, pictures, links = false, showVideo = false }: { body: string; pictures?: unknown; links?: boolean; showVideo?: boolean }) {
  const pics = readPictures(pictures);
  const { words: text, stage } = stageIn(body);
  const { video, words } = showVideo ? videoIn(text) : { video: null, words: text };
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {words.trim().split(/\n{2,}/).map((block, i) => {
        // Only the team's own updates can have one.
        const { groups, words: rest } = links || showVideo ? looksIn(block) : { groups: [], words: block };
        if (groups.length && !rest) return <LooksStripLater key={i} groups={groups} />;
        const lines = block.split("\n");
        const start = lines.findIndex((l) => /^[-•] /.test(l));
        if (start >= 0 && lines.slice(start).every((l) => /^[-•] /.test(l))) {
          return (
            <div key={i}>
              {start > 0 && <p className="mb-1 whitespace-pre-wrap">{inline(lines.slice(0, start).join("\n"), links)}</p>}
              <ul className="list-disc space-y-1 pl-5">
                {lines.slice(start).map((l, j) => <li key={j}>{inline(l.slice(2), links)}</li>)}
              </ul>
            </div>
          );
        }
        return <p key={i} className="whitespace-pre-wrap break-words">{inline(block, links)}</p>;
      })}
      {stage && <StagePost {...stage} />}
      {video && <PostVideoPlayer video={video} />}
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
