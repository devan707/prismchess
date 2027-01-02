import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { postStage, stageToShare } from "@/lib/stage-post.functions";
import type { Level, Quest } from "@/quests/quests";
import { forgetFeed } from "@/components/community/feed-store";
import { StagePost } from "@/components/community/StagePost";
export default function PostStage({
  quest,
  level,
  onClose,
}: {
  quest: Quest;
  level: Level;
  onClose: () => void;
}) {
  const [words, setWords] = useState("Can you beat my best? Give this stage a try!");
  const read = useServerFn(stageToShare),
    save = useServerFn(postStage),
    queries = useQueryClient();
  const record = useQuery({
    queryKey: ["stage-share", quest.id, level],
    queryFn: () => read({ data: { quest: quest.id, level } }),
    staleTime: 0,
  });
  const posting = useMutation({
    mutationFn: save,
    onSuccess: (result) => {
      forgetFeed();
      void queries.invalidateQueries({ queryKey: ["feed"] });
      void queries.invalidateQueries({ queryKey: ["home-feed"] });
      void queries.invalidateQueries({ queryKey: ["forum"] });
      toast.success(
        result.existing ? "You already shared this stage today" : "Posted to the feed",
        { description: "It's in Community → Dark Prism too." },
      );
      onClose();
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogTitle>Challenge the feed</DialogTitle>
        <DialogDescription>
          Share your saved best, not every attempt. Fewest turns and best time may come from
          different runs.
        </DialogDescription>
        {record.isPending ? (
          <p role="status">Loading your saved record…</p>
        ) : record.error ? (
          <p role="alert">{record.error.message}</p>
        ) : (
          <>
            <p className="text-sm font-semibold">{record.data.result}</p>
            <StagePost quest={quest} level={level} />
            <Textarea
              aria-label="Your challenge"
              maxLength={500}
              value={words}
              onChange={(e) => setWords(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              One post per stage and difficulty each day. You can reply to your post with another
              result.
            </p>
            {posting.error && <p role="alert">{posting.error.message}</p>}
            <Button
              disabled={posting.isPending}
              onClick={() => posting.mutate({ data: { quest: quest.id, level, words } })}
            >
              {posting.isPending ? "Posting…" : "Post to feed"}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
