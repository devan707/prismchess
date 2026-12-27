/** A YouTube video, playing. Put it on the page only after a tap: from then on YouTube knows. */
export function YouTubeFrame({ id, title, className = "" }: { id: string; title: string; className?: string }) {
  return (
    <iframe
      title={title}
      src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className={`block rounded-xl border bg-black ${className}`}
    />
  );
}
