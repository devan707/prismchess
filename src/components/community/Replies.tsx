import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AdminMenu, type AdminAction } from "@/components/admin/AdminMenu";
import { PostBody } from "@/components/announcements/PostBody";
import { NameBadges } from "@/components/badges/BadgePicture";
import { LevelTag } from "@/components/levels/LevelTag";
import { Avatar, EditBox, PostingAs } from "@/components/forum/parts";
import { HiddenNote } from "@/components/HiddenNote";
import { ChevronDown } from "@/components/icons";
import { NpcTag } from "@/components/social/NpcTag";
import { SharedCard } from "@/components/social/SharedCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ForumTopicPage } from "@/lib/forum.functions";
import type { ReactionCode } from "@/lib/reactions";
import { replyTree, type Branch } from "@/lib/reply-tree";
import { when } from "@/lib/when";
import { PostMenu } from "./PostMenu";
import { Reactions } from "./Reactions";

type Reply = ForumTopicPage["replies"][number];

interface Doing {
  /** Null for someone who only reads. */
  me: ForumTopicPage["me"];
  joinTo?: string;
  /** True once it's posted. */
  say: (text: string, answers: string) => Promise<boolean>;
  onTap: (r: Reply, code: ReactionCode | "heart") => void;
  /** True once it's saved. */
  onEdit: (id: string, text: string) => Promise<boolean>;
  onDelete: (id: string) => void;
  onBlocked: () => void;
  staff?: (id: string) => AdminAction[];
}

/** Replies with their answers under them, three deep. A tap on the arrow folds one away. */
export function Replies({ replies, ...doing }: { replies: Reply[] } & Doing) {
  const tree = useMemo(() => replyTree(replies), [replies]);
  return (
    <ul className="space-y-2">
      {tree.map((b) => <li key={b.id} className="prism-panel rounded-xl border px-3 pb-1 pt-2"><One branch={b} {...doing} /></li>)}
    </ul>
  );
}

const count = (b: Branch<Reply>): number => b.under.reduce((n, u) => n + (u.reply ? 1 : 0) + count(u), 0);

function One({ branch: b, ...doing }: { branch: Branch<Reply> } & Doing) {
  const { me, joinTo, say, onTap, onEdit, onDelete, onBlocked, staff } = doing;
  const [shut, setShut] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [editing, setEditing] = useState(false);
  const r = b.reply;
  const under = b.under.length > 0 && (
    <ul className="branch mb-1.5 mt-1 space-y-1 pl-3">{b.under.map((u) => <li key={u.id}><One branch={u} {...doing} /></li>)}</ul>
  );
  if (!r) return <div className="pt-1"><p className="py-1 text-sm italic text-muted-foreground">This reply isn't here anymore.</p>{under}</div>;

  const name = r.author?.name ?? "Former player";
  const folded = 1 + count(b);
  return (
    <div>
      <div className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
        <Avatar author={r.author} className="h-7 w-7 text-xs" />
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {r.author?.username
            ? <Link to="/u/$username" params={{ username: r.author.username }} className="truncate text-sm font-medium text-foreground hover:underline">{name}</Link>
            : <span className="truncate text-sm font-medium text-foreground">{name}</span>}
          {r.author?.npc ? <NpcTag /> : <LevelTag level={r.author?.level} />}
          <NameBadges ids={r.author?.badges} featured={r.author?.featured} />
          <span className="shrink-0">· <time dateTime={r.created_at} title={new Date(r.created_at).toLocaleString()}>{when(r.created_at)}</time>{r.edited_at && " · edited"}</span>
        </div>
        <button type="button" className="act -mr-2 shrink-0" aria-expanded={!shut} aria-label={shut ? `Show ${name}'s reply` : `Fold away ${name}'s reply${folded > 1 ? " and its answers" : ""}`} onClick={() => setShut(!shut)}>
          {shut && folded > 1 && <span className="text-xs">{folded}</span>}
          <ChevronDown className={`h-4 w-4 transition ${shut ? "-rotate-90" : ""}`} aria-hidden />
        </button>
      </div>
      {!shut && (
        <>
          {editing
            ? <EditBox body={r.body} onSave={async (t) => { if (await onEdit(r.id, t)) setEditing(false); }} onCancel={() => setEditing(false)} />
            : <div className="break-words"><PostBody body={r.body} /></div>}
          {r.shared && <SharedCard card={r.shared} />}
          <HiddenNote hidden={r.is_hidden} />
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <Reactions post={r} what="reply" onTap={(code) => onTap(r, code)} joinTo={joinTo} />
            {me && (
              <span className="-mr-2 flex shrink-0 items-center">
                <button type="button" className="act" aria-expanded={answering} aria-label={`Reply to ${name}`} onClick={() => setAnswering(!answering)}>Reply</button>
                {staff && me.id !== r.author_id && <AdminMenu show actions={staff(r.id)} />}
                <PostMenu kind="reply" id={r.id} own={me.id === r.author_id} author={r.author_id} name={name} onEdit={() => setEditing(true)} onDelete={() => onDelete(r.id)} onBlocked={onBlocked} />
              </span>
            )}
          </div>
          {answering && me && <Answer to={name} me={me} onCancel={() => setAnswering(false)} send={async (t) => { if (await say(t, r.id)) setAnswering(false); }} />}
          {under}
        </>
      )}
    </div>
  );
}

function Answer({ to, me, send, onCancel }: { to: string; me: { name: string }; send: (text: string) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2 pb-3 pt-1"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await send(text.trim());
        setBusy(false);
      }}
    >
      <Textarea autoFocus required aria-label={`Your answer to ${to}`} placeholder={`Answer ${to}`} rows={3} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} />
      <PostingAs me={me} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !text.trim()}>{busy ? "Posting…" : "Post answer"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
