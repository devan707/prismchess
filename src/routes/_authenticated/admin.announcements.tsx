import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  listAllAnnouncementsAdmin,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  togglePinned,
  toggleActive,
} from "@/lib/announcements.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MAX_PICTURES, UPDATE_KINDS, readPictures, updateLabel, updatePictureSrc, type UpdatePicture } from "@/lib/updates";
import { ArrowLeft, ImagePlus, Pin, Plus, Trash2, MessageSquare, Pencil } from "@/components/icons";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/AdminShell";
import { ask } from "@/components/ui/ask";
import { OwnWork } from "@/components/art/OwnWork";
import { PostVideoPlayer } from "@/components/community/PostMedia";
import { uploadArt } from "@/lib/art.functions";
import { wholePicture } from "@/lib/image-edit";
import { firstVideoLink, POST_PICTURE_SIZE, videoIn } from "@/lib/post-media";
export const Route = createFileRoute("/_authenticated/admin/announcements")({
  component: AnnouncementsAdmin,
});

type Row = Awaited<ReturnType<typeof listAllAnnouncementsAdmin>>[number];

/** What an announcement can be. The last few are older kinds without a forum section. */
const KINDS = [...UPDATE_KINDS, ...(["welcome", "feature", "variant", "challenge", "general"] as const).map((value) => ({ value, label: value }))];

interface FormState {
  id?: string;
  title: string;
  body: string;
  kind: (typeof KINDS)[number]["value"];
  ctaLabel: string;
  ctaHref: string;
  pinned: boolean;
  /** Draft, out now, or out at `at`. */
  when: "draft" | "now" | "later";
  at: string;
  /** It was out when it was opened. */
  wasOut: boolean;
  syncForumThread: boolean;
  pictures: UpdatePicture[];
  video: string;
}

const emptyForm: FormState = {
  title: "",
  body: "",
  kind: "update",
  ctaLabel: "",
  ctaHref: "",
  pinned: false,
  when: "draft",
  at: "",
  wasOut: false,
  syncForumThread: true,
  pictures: [],
  video: "",
};

/** A time as the field wants it, on this device's clock. */
const forField = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
/** Tomorrow at nine, to begin with. */
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return forField(d); };
const readable = (t: string) => new Date(t).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function AnnouncementsAdmin() {
  const list = useServerFn(listAllAnnouncementsAdmin);
  const create = useServerFn(createAnnouncement);
  const update = useServerFn(updateAnnouncement);
  const del = useServerFn(deleteAnnouncement);
  const setPin = useServerFn(togglePinned);
  const setActive = useServerFn(toggleActive);
  const upload = useServerFn(uploadArt);

  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [own, setOwn] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const video = videoIn(form.video.trim()).video;
  const badVideo = !!form.video.trim() && !video;

  const load = () =>
    list({})
      .then(setRows)
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"));

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const setPicture = (i: number, patch: Partial<UpdatePicture>) =>
    setForm({ ...form, pictures: form.pictures.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  const openNew = () => { setForm(emptyForm); setOwn(false); setOpen(true); };
  const openEdit = (r: Row) => {
    setForm({
      id: r.id,
      title: r.title,
      body: videoIn(r.body).words,
      kind: (r.kind as FormState["kind"]) ?? "general",
      ctaLabel: r.cta_label ?? "",
      ctaHref: r.cta_href ?? "",
      pinned: r.pinned,
      when: r.active ? "now" : r.publish_at ? "later" : "draft",
      at: r.publish_at ? forField(new Date(r.publish_at)) : "",
      wasOut: r.active,
      syncForumThread: r.to_forum,
      pictures: readPictures(r.pictures),
      video: firstVideoLink(r.body),
    });
    setOwn(false);
    setOpen(true);
  };

  const addPictures = async (files: File[]) => {
    const room = MAX_PICTURES - form.pictures.length;
    if (!room) return;
    if (!own) { toast.error("First tick that you made the picture or may use it."); return; }
    if (files.length > room) toast.message(`An announcement can have ${MAX_PICTURES} pictures.`);
    setUploading(true);
    try {
      for (const f of files.slice(0, room)) {
        const blob = await wholePicture(f, POST_PICTURE_SIZE);
        const data = new FormData();
        data.set("kind", "post");
        data.set("own", "yes");
        data.set("file", blob, "picture.jpg");
        const result = await upload({ data });
        setForm((current) => ({ ...current, pictures: [...current.pictures, { src: result.url, alt: "" }] }));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The picture didn't upload. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (form.title.trim().length < 3) { toast.error("Title is too short."); return; }
    if (form.body.trim().length < 1) { toast.error("Body is required."); return; }
    if (badVideo) { toast.error("That isn't a YouTube video. Copy the link from its page or its Share button."); return; }
    const badPicture = form.pictures.find((p) => p.src.trim() && (!updatePictureSrc(p.src.trim()) || !p.alt.trim()));
    if (badPicture) { toast.error("Each picture needs an uploaded picture or a file address, and a few words saying what it shows."); return; }
    if (form.when === "later" && !(Date.parse(form.at) > Date.now() + 60_000)) { toast.error("Pick a time that's at least two minutes from now."); return; }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        body: [form.body.trim(), form.video.trim()].filter(Boolean).join("\n\n"),
        kind: form.kind,
        ctaLabel: form.ctaLabel.trim() || null,
        ctaHref: form.ctaHref.trim() || null,
        pinned: form.pinned,
        active: form.when === "now",
        publishAt: form.when === "later" ? new Date(form.at).toISOString() : null,
        syncForumThread: form.syncForumThread,
        pictures: form.pictures.map((p) => ({ src: p.src.trim(), alt: p.alt.trim() })).filter((p) => p.src),
      };
      const said = form.when === "later" ? `Scheduled for ${readable(form.at)}` : form.when === "draft" ? "Draft saved. Only admins can see it." : form.wasOut ? "Saved" : "Published";
      if (form.id) {
        await update({ data: { id: form.id, ...payload } });
        toast.success(said);
      } else {
        await create({ data: payload });
        toast.success(said);
      }
      setOpen(false);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Announcements"
      back="/more"
      intro="A published post pops up once for signed-in players. The newest “What's new” post also shows on Home."
      actions={<Button size="sm" className="h-11" onClick={openNew}><Plus /> New post</Button>}
    >
        {rows === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card/40 p-8 text-center text-sm text-muted-foreground">
            No announcements yet.
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="prism-panel rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {r.pinned && <Badge variant="secondary" className="gap-1 text-xs"><Pin className="h-3 w-3" /> Pinned</Badge>}
                      <Badge variant={r.active ? "default" : "outline"} className="text-xs">
                        {r.active ? "Published" : r.publish_at ? "Scheduled" : "Draft"}
                      </Badge>
                      <Badge variant="outline" className="text-xs first-letter:uppercase">{updateLabel(r.kind) ?? r.kind}</Badge>
                      {r.forum_topic_id && (
                        <Link
                          to="/forum/$topicId"
                          params={{ topicId: r.forum_topic_id }}
                          className="text-xs inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                        >
                          <MessageSquare className="h-3 w-3" /> Thread
                        </Link>
                      )}
                    </div>
                    <h2 className="title-card">{r.title}</h2>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{r.body}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {r.active ? new Date(r.published_at).toLocaleString() : r.publish_at ? `Goes out ${readable(r.publish_at)}` : "Not published"}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                      <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => { await setPin({ data: { id: r.id, pinned: !r.pinned } }).catch((e) => toast.error(e instanceof Error ? e.message : "Failed")); load(); }}
                    >
                      {r.pinned ? "Unpin" : "Pin"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        if (!r.active && !(await ask({ title: `Publish “${r.title}”?`, line: "Every player sees it.", yes: "Publish" }))) return;
                        try { await setActive({ data: { id: r.id, active: !r.active } }); }
                        catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                        load();
                      }}
                    >
                      {r.active ? "Take down" : r.publish_at ? "Publish now" : "Publish"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={async () => {
                        if (!(await ask({ title: `Delete “${r.title}”?`, line: r.to_forum && r.forum_topic_id ? "Its forum thread goes away too. This can't be undone." : "This can't be undone.", yes: "Delete", danger: true }))) return;
                        await del({ data: { id: r.id } });
                        load();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}


      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit announcement" : "New announcement"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="ann-title">Title</Label>
              <Input id="ann-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="ann-body">Body</Label>
              <Textarea
                id="ann-body"
                rows={6}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Pictures (optional)</Label>
              <p className="text-xs text-muted-foreground">Upload up to six pictures, or use a file address. The first one becomes the Home feed thumbnail.</p>
              <OwnWork checked={own} onChange={setOwn} many={form.pictures.length > 1} disabled={saving || uploading} />
              <input ref={file} type="file" accept="image/*" multiple aria-label="Pictures for the announcement" className="hidden"
                onChange={(e) => { void addPictures([...(e.target.files ?? [])]); e.target.value = ""; }} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={saving || uploading || form.pictures.length >= MAX_PICTURES} onClick={() => file.current?.click()}>
                  <ImagePlus className="h-4 w-4 mr-1" /> {uploading ? "Uploading…" : "Upload pictures"}
                </Button>
                {form.pictures.length < MAX_PICTURES && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, pictures: [...form.pictures, { src: "", alt: "" }] })}>
                    <Plus className="h-4 w-4 mr-1" /> Add by file address
                  </Button>
                )}
              </div>
              {form.pictures.map((p, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border p-2">
                  {p.src && <img src={p.src} alt="" className="h-16 w-16 shrink-0 rounded-md border object-cover" />}
                  <div className="min-w-0 flex-1 space-y-2">
                    <Input aria-label={`Picture ${i + 1} file`} placeholder="Uploaded picture or /updates/…" value={p.src} onChange={(e) => setPicture(i, { src: e.target.value })} />
                    <Input aria-label={`Picture ${i + 1} description`} placeholder="What it shows" value={p.alt} maxLength={160} onChange={(e) => setPicture(i, { alt: e.target.value })} />
                  </div>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove picture ${i + 1}`} onClick={() => setForm({ ...form, pictures: form.pictures.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ann-video">YouTube video <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="ann-video" type="url" inputMode="url" maxLength={300} placeholder="A YouTube link" value={form.video} aria-invalid={badVideo} aria-describedby="ann-video-help" onChange={(e) => setForm({ ...form, video: e.target.value })} />
              <p id="ann-video-help" className={`text-xs ${badVideo ? "text-destructive" : "text-muted-foreground"}`}>{badVideo ? "That isn't a YouTube video. Copy the link from its page or its Share button." : "A trailer or a bit of gameplay. It plays after someone taps it."}</p>
              {video && <PostVideoPlayer key={video.id} video={video} />}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Kind</Label>
                <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as FormState["kind"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {KINDS.map((k) => (
                      <SelectItem key={k.value} value={k.value} className="first-letter:uppercase">{k.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="ann-cta-label">CTA label (optional)</Label>
                <Input
                  id="ann-cta-label"
                  value={form.ctaLabel}
                  onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                  placeholder="e.g. Try it now"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ann-cta-href">CTA link (optional)</Label>
              <Input
                id="ann-cta-href"
                value={form.ctaHref}
                onChange={(e) => setForm({ ...form, ctaHref: e.target.value })}
                placeholder="/pieces or https://…"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm">Pinned</Label>
                <p className="text-xs text-muted-foreground">Shown first, here and in the forum's Updates.</p>
              </div>
              <Switch checked={form.pinned} onCheckedChange={(v) => setForm({ ...form, pinned: v })} />
            </div>
            <fieldset className="space-y-2 rounded-lg border p-3">
              <legend className="sr-only">When does it go out?</legend>
              <div className="grid grid-cols-3 gap-2">
                {([["draft", form.wasOut ? "Take down" : "Draft"], ["now", form.wasOut ? "Published" : "Publish now"], ["later", "Schedule"]] as const)
                  .filter(([w]) => w !== "later" || !form.wasOut)
                  .map(([w, name]) => <button key={w} type="button" className="pick px-1" aria-pressed={form.when === w} onClick={() => setForm({ ...form, when: w, at: w === "later" ? form.at || tomorrow() : form.at })}>{name}</button>)}
              </div>
              {form.when === "later" && (
                <div className="space-y-1.5">
                  <Label htmlFor="ann-at">Goes out at</Label>
                  <Input id="ann-at" type="datetime-local" required min={forField(new Date())} value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} />
                </div>
              )}
              <p className="text-xs text-muted-foreground">{form.when === "later" ? `Your time (${Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll("_", " ")}). Until then only admins can see it.` : form.when === "draft" ? "Only admins can see it. Its forum thread is hidden too, and keeps its replies." : "Every player sees it."}</p>
            </fieldset>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label className="text-sm">Post in the forum too</Label>
                <p className="text-xs text-muted-foreground">Goes in the Updates section, where players can reply.</p>
              </div>
              <Switch checked={form.syncForumThread} onCheckedChange={(v) => setForm({ ...form, syncForumThread: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving…" : form.when === "later" ? "Schedule" : form.when === "draft" ? "Save draft" : form.wasOut ? "Save" : "Publish"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
