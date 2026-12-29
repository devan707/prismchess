import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShareGame } from "@/components/designer/ShareGame";
import { useShareNow } from "@/components/designer/useShareNow";
import { saveSavedGame } from "@/game/library";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import { getAccountUser } from "@/lib/guest";
import { wishOf } from "@/lib/make-draft";
import { gamePost } from "@/lib/post";
import { aboutOf, type MyGame } from "@/lib/share-ask";
import { closeShareMine, openShare } from "@/lib/social-store";

/** The share step for a game someone made, wherever they are. The same step as in the editor.
 *  Without an account the game is kept on this device, and they come back to this. */
export default function ShareMine({ game }: { game: MyGame }) {
  const navigate = useNavigate();
  const { keep, shareNow, busy } = useShareNow();
  const [ready, setReady] = useState(false);
  const [about, setAbout] = useState(() => aboutOf(game));
  const [guide, setGuide] = useState<GameTutorial | undefined>(game.tutorial);

  useEffect(() => {
    let alive = true;
    void getAccountUser().then((user) => {
      if (!alive) return;
      if (user) return setReady(true);
      const id = game.savedId ?? saveSavedGame(game.name, game.design, {
        description: about, tutorial: guide ?? buildBaseTutorial({ name: game.name, description: about, design: game.design }), remixedFromId: game.remixedFromId,
      }).id;
      closeShareMine();
      toast.message("Sharing with everyone needs a free account. Your game waits here.");
      void navigate({ to: "/auth", search: { redirect: `/create?share=${id}` } as never });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [show, setShow] = useState(true);
  const wish = wishOf(game.savedId);

  const share = async () => {
    try {
      const res = await shareNow({ ...game, description: about.trim(), tutorial: guide }, show);
      closeShareMine();
      openShare({ post: gamePost({ id: res.id, slug: res.slug, name: game.name }), name: game.name, path: `/g/${res.slug}`, fresh: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't share it. Try again.");
    }
  };

  return (
    <ShareGame
      open={ready} onOpenChange={(o) => { if (!o) closeShareMine(); }}
      name={game.name} about={about} onAbout={setAbout} design={game.design} guide={guide} onGuide={setGuide}
      write={keep.tutorialFor} updating={false} busy={busy} onShare={() => void share()}
      wish={wish ? { words: wish, on: show, onChange: setShow } : undefined}
    />
  );
}
