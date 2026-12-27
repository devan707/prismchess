import { useEffect } from "react";
import { CommentThread } from "@/components/social/CommentThread";
import { PrivateNotes } from "@/components/social/PrivateNotes";
import { short, type Post } from "@/lib/post";
import { usePost } from "@/lib/social-store";

/** The comments on a game's or piece's own page: the same thread that slides up from a card. */
export function CommentsSection({ post }: { post: Post }) {
  const { comments } = usePost(post);
  // Someone sent here to answer lands on the comments, once the page has its full height.
  useEffect(() => {
    if (window.location.hash !== "#comments") return;
    const t = setTimeout(() => document.getElementById("comments")?.scrollIntoView({ block: "start" }), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <PrivateNotes post={post} />
      <section id="comments" className="scroll-mt-20">
        <h2 className="title-section mb-2">{comments ? `Comments (${short(comments)})` : "Comments"}</h2>
        <CommentThread post={post} />
      </section>
    </>
  );
}
