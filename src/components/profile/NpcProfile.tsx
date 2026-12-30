import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Heart, MessageCircle, Shield } from "@/components/icons";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { NpcTag } from "@/components/social/NpcTag";
import { ReportDialog } from "@/components/social/ReportDialog";
import { Button } from "@/components/ui/button";
import { ABOUT_NPCS, type Npc } from "@/lib/npcs";
import { readNpcTaste, type NpcTaste } from "@/lib/npcs.functions";
import { openOrCreateDmThread } from "@/lib/social.functions";

/** The page of one of the game's own characters: what it is, what it's for and what it likes. */
export function NpcProfile({ npc, onBlock }: { npc: Npc; onBlock: () => void }) {
  const [taste, setTaste] = useState<NpcTaste | null>(null);
  useEffect(() => { readNpcTaste({ data: { key: npc.key } }).then(setTaste).catch(() => {}); }, [npc.key]);
  const navigate = useNavigate();
  const message = async () => {
    try {
      const { threadId } = await openOrCreateDmThread({ data: { otherId: npc.id } });
      void navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch (e) { toast.error(e instanceof Error && e.message ? e.message : "That didn't work. Try again."); }
  };
  return (
    <div className="space-y-6 px-1 py-2">
      <div className="flex items-center gap-4">
        <span aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted text-2xl"><AvatarFace avatar={npc.avatar} name={npc.name} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><p className="truncate font-semibold">@{npc.username}</p><NpcTag className="h-6 px-1.5 text-xs" /></div>
          <p className="mt-0.5 text-sm text-muted-foreground">{npc.job}</p>
        </div>
      </div>

      <section className="prism-panel space-y-3 rounded-xl border p-4 text-sm leading-relaxed">
        <p>{ABOUT_NPCS}</p>
        <p className="font-medium">{npc.taste}</p>
      </section>

      {!!taste?.played && (
        <section aria-labelledby="npc-liked">
          <h2 id="npc-liked" className="title-section mb-1">Games I liked</h2>
          <p className="mb-3 text-sm text-muted-foreground">{taste.liked.length ? `Out of ${taste.played} I played and wrote about.` : `None yet, out of ${taste.played} I played and wrote about.`}</p>
          <ul className="space-y-2">
            {taste.liked.map((g) => (
              <li key={g.slug}>
                <Link to="/g/$slug" params={{ slug: g.slug }} className="prism-panel flex min-h-12 items-center gap-3 rounded-xl border px-4 text-sm font-medium hover:border-foreground/40">
                  <Heart className="h-4 w-4 shrink-0 fill-current text-heart" aria-hidden /> <span className="truncate">{g.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={message}><MessageCircle className="mr-1 h-4 w-4" /> Message</Button>
        <Button variant="ghost" onClick={onBlock}><Shield className="mr-1 h-4 w-4" /> Block</Button>
        <ReportDialog targetType="user" targetId={npc.id} />
      </div>
    </div>
  );
}
