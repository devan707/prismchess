import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { NpcChat } from "@/components/npcs/NpcChat";
import { Personality } from "@/components/npcs/Personality";
import { Rules } from "@/components/npcs/Rules";
import { whatWentWrong } from "@/components/npcs/words";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { AdminShell } from "@/components/admin/AdminShell";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { readNpcBook, type NpcBook } from "@/lib/npc-teach.functions";
import { NPCS, type Npc } from "@/lib/npcs";

export const Route = createFileRoute("/_authenticated/admin/npcs_/$key")({
  head: ({ params }) => ({ meta: [{ title: `${NPCS.find((n) => n.key === params.key)?.name ?? "NPC"} · Prism Chess` }, { name: "robots", content: "noindex" }] }),
  component: NpcPage,
});

function NpcPage() {
  const { key } = Route.useParams(), npc = NPCS.find((n) => n.key === key);
  if (!npc) return <AdminShell title="NPCs" back="/admin/npcs"><p className="py-10 text-center text-sm">There's no NPC here.</p></AdminShell>;
  return <AdminShell title={npc.name} back="/admin/npcs"><Book key={npc.key} npc={npc} /></AdminShell>;
}

/** What the owner teaches one of them: how it talks, and the rules it keeps. */
function Book({ npc }: { npc: Npc }) {
  const [book, setBook] = useState<NpcBook | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const load = useCallback(() => readNpcBook({ data: { key: npc.key } }).then((b) => { setBook(b); setWrong(null); }).catch((e) => setWrong(whatWentWrong(e))), [npc.key]);
  useEffect(() => { void load(); }, [load]);
  if (!book) return wrong
    ? <div className="space-y-3 py-10 text-center text-sm"><p role="alert">{wrong === "Admin only" ? "This page is for admins." : wrong}</p>{wrong !== "Admin only" && <Button variant="outline" onClick={load}>Try again</Button>}</div>
    : <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="space-y-8 py-2">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted"><AvatarFace npc={npc.key} /></span>
        <div className="min-w-0"><NpcTag /><p className="mt-1 text-sm text-muted-foreground">{npc.job}</p></div>
      </div>
      {wrong && <p role="alert" className="text-sm text-destructive">{wrong} <Button variant="outline" onClick={load}>Try again</Button></p>}
      <NpcChat npc={npc.key} onChange={load} />
      <Personality npc={npc.key} saved={book.voice} original={book.original} onSaved={load} />
      <Rules npc={npc.key} rules={book.rules} onChange={load} />
    </div>
  );
}
