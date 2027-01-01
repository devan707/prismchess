import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { rulesInWords } from "@/game/explain";
import { specialPieces } from "@/game/tutorials";
import type { Design } from "@/game/types";
import type { Post } from "@/lib/post";
import { readPost } from "@/lib/post.functions";
import { getPieceBySlug } from "@/lib/piece-builder.functions";
import { sharedOn } from "@/lib/share";
import { shareWords, type Place, type ShareFacts } from "@/lib/share-words";
import { getPublishedGame } from "@/lib/social.functions";

const PLACES: { place: Place; label: string }[] = [{ place: "reddit", label: "Reddit" }, { place: "discord", label: "Discord" }, { place: "x", label: "X" }];

async function factsOf(post: Post): Promise<ShareFacts | null> {
  const mine = readPost({ data: { kind: post.kind, id: post.id } }).then((r) => !!r?.mine).catch(() => false);
  if (post.kind === "piece") {
    const got = await getPieceBySlug({ data: { slug: post.slug } });
    return got && { kind: "piece", name: got.name, about: got.description, mine: await mine };
  }
  const got = await getPublishedGame({ data: { slug: post.slug } });
  if (!got) return null;
  const design = got.game.design as unknown as Design;
  return { kind: "game", name: got.game.name, about: got.game.description, rows: design.rows, cols: design.cols, pieces: [...new Set(specialPieces(design).map((p) => p.name))], rules: design.rules ? rulesInWords(design) : [], mine: await mine };
}

/** A post for each place, written from the game itself. They change what they like, then copy it. */
export default function ShareWords({ post, url }: { post: Post; url: string }) {
  const [facts, setFacts] = useState<ShareFacts | "failed" | null>(null);
  const [place, setPlace] = useState<Place>("reddit");
  /** What they changed, for each place. */
  const [own, setOwn] = useState<Partial<Record<Place, { title?: string; text: string }>>>({});
  useEffect(() => {
    let alive = true;
    factsOf(post).then((f) => { if (alive) setFacts(f ?? "failed"); }).catch(() => { if (alive) setFacts("failed"); });
    return () => { alive = false; };
  }, [post]);
  if (!facts) return <p role="status" className="py-4 text-center text-sm text-muted-foreground">Writing it…</p>;
  if (facts === "failed") return <p role="alert" className="py-2 text-sm text-muted-foreground">Couldn't write it right now. Your link works as always.</p>;
  const now = own[place] ?? shareWords(facts, place, sharedOn(url, place));
  const label = PLACES.find((p) => p.place === place)!.label;
  const copy = async (text: string, said: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(said); } catch { toast.error("Couldn't copy it"); }
  };
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Where it goes" className="grid grid-cols-3 gap-2">
        {PLACES.map((p) => <button key={p.place} type="button" className="pick" aria-pressed={place === p.place} onClick={() => setPlace(p.place)}>{p.label}</button>)}
      </div>
      {now.title !== undefined && (
        <div className="flex gap-2">
          <Input aria-label="Title" maxLength={300} value={now.title} onChange={(e) => setOwn({ ...own, [place]: { ...now, title: e.target.value } })} />
          <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Copy the title" onClick={() => void copy(now.title!, "Title copied")}><Copy /></Button>
        </div>
      )}
      <Textarea aria-label={`Your post for ${label}`} rows={place === "reddit" ? 8 : 5} value={now.text} onChange={(e) => setOwn({ ...own, [place]: { ...now, text: e.target.value } })} />
      <Button className="h-11 w-full" onClick={() => void copy(now.text, `Copied for ${label}`)}><Copy /> Copy the text</Button>
    </div>
  );
}
