/** Who hears about a comment, and in which words. Whoever is answered hears that first of all.
 *  A new comment also reaches up to 30 others who wrote one; an answer doesn't. */
export function whoToTell(o: { writer: string; maker: string | null; answered: string | null; top: string | null; others: string[]; what: string }) {
  const tell = new Map<string, { kind: "comment_reply" | "game_comment"; says: string }>();
  const add = (id: string | null, kind: "comment_reply" | "game_comment", says: string) => {
    if (id && id !== o.writer && !tell.has(id)) tell.set(id, { kind, says });
  };
  add(o.answered, "comment_reply", "replied to your comment");
  add(o.maker, "game_comment", `commented on your ${o.what}`);
  add(o.top, "comment_reply", "replied under your comment");
  if (!o.answered) for (const id of o.others.slice(0, 30)) add(id, "game_comment", o.writer === o.maker ? "wrote in the comments" : "commented too");
  return tell;
}
