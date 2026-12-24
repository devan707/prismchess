import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createTopic } from "@/lib/forum.functions";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AppShell } from "@/components/shell/AppShell";
import { BackToForum, errorText, PostingAs } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Gamepad2, X } from "@/components/icons";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/forum/new")({
  head: () => ({ meta: [{ title: "New topic — Prism Chess" }] }),
  component: NewTopicPage,
});

const SHARE_KEY = "forum:pendingShare";
type PendingShare = { design: unknown; name: string };

/** A game someone chose to post, left here by the share menu on the play page. */
function readShare(): PendingShare | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHARE_KEY) ?? "null") as PendingShare | null;
    return parsed?.design && typeof parsed.name === "string" ? { ...parsed, name: parsed.name.slice(0, 80) } : null;
  } catch {
    return null;
  }
}

function NewTopicPage() {
  const navigate = useNavigate();
  const create = useServerFn(createTopic);
  const { isModOrAdmin } = useIsAdmin();
  const [share, setShare] = useState<PendingShare | null>(readShare);
  const [title, setTitle] = useState(share?.name ?? "");
  const [body, setBody] = useState("");
  const [featured, setFeatured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<{ name: string } | null>(null);

  useEffect(() => {
    supabase.rpc("get_my_profile").then(({ data }) => {
      const p = data as { username?: string; display_name?: string | null } | null;
      if (p?.username) setMe({ name: p.display_name || p.username });
    });
  }, []);

  const clearShare = () => {
    setShare(null);
    localStorage.removeItem(SHARE_KEY);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await create({
        data: {
          title: title.trim(),
          body: body.trim(),
          isFeatured: featured,
          sharedDesign: share ? { design: share.design, name: share.name } : undefined,
        },
      });
      localStorage.removeItem(SHARE_KEY);
      void navigate({ to: "/forum/$topicId", params: { topicId: id }, replace: true });
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <BackToForum />
      <h1 className="mb-4 px-1 font-display text-2xl font-bold">New topic</h1>
      <form onSubmit={submit} className="space-y-4">
        {share && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 py-1 pl-3 pr-1 text-sm">
            <span className="inline-flex min-w-0 items-center gap-2">
              <Gamepad2 className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="truncate">Your game <strong>{share.name}</strong> goes with this post</span>
            </span>
            <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={clearShare} aria-label="Take the game off this post">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="title">Title</Label>
          <Input id="title" className="h-11" required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="body">What do you want to say?</Label>
          <Textarea id="body" required maxLength={8000} rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        {isModOrAdmin && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox checked={featured} onCheckedChange={(v) => setFeatured(v === true)} />
            Mark as featured
          </label>
        )}
        <PostingAs me={me} />
        <Button type="submit" className="h-11 w-full sm:w-auto" disabled={busy || title.trim().length < 3 || !body.trim()}>
          {busy ? "Posting…" : "Post topic"}
        </Button>
      </form>
    </AppShell>
  );
}
