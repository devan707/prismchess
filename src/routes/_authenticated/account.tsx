import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useSignOut } from "@/hooks/useSignOut";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { RESET_PATH } from "@/lib/password-reset";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Your account · Prism Chess" }] }),
  component: AccountPage,
});

interface Me { email: string; /** They sign in with a password, not with Google. */ password: boolean; /** An address that waits for its link to be opened. */ next?: string }
type Doing = "email" | "password" | "delete" | null;

/** Checks the password they sign in with. Null when it's right, or what to say. */
async function wrongPassword(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return null;
  return error.code === "invalid_credentials" ? "That password isn't right." : error.message;
}

function AccountPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [doing, setDoing] = useState<Doing>(null);
  const [failed, setFailed] = useState(false);
  const signOut = useSignOut();
  const { isModOrAdmin } = useIsAdmin();
  useEffect(() => {
    // Asked fresh, so an address that was just changed shows.
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setMe({ email: user.email ?? "", password: !!user.identities?.some((i) => i.provider === "email"), next: user.new_email });
      else setFailed(true);
    }, () => setFailed(true));
  }, []);
  if (!me) return <AppShell title="Account" back="/more" width="narrow"><p role="status" className="py-10 text-center text-sm text-muted-foreground">{failed ? "Couldn't load your account. Check your connection and try again." : "Loading…"}</p></AppShell>;

  const everywhere = async () => {
    if (!(await ask({ title: "Sign out on every device?", line: "This one too. The others can take up to an hour.", yes: "Sign out everywhere" }))) return;
    await signOut({ everywhere: true }).catch(() => toast.error("That didn't work. Check your connection and try again."));
  };
  return (
    <AppShell title="Account" back="/more" intro="Only you see this." width="narrow">
      <div className="space-y-8">
        <Part title="Email">
          <p className="font-medium [overflow-wrap:anywhere]">{me.email}</p>
          {me.next && <p className="mt-1 text-muted-foreground">Changes to <span className="[overflow-wrap:anywhere] text-foreground">{me.next}</span> once you open the link we sent.</p>}
          {!me.password ? <p className="mt-1 text-muted-foreground">You sign in with this Google account.</p>
            : doing === "email" ? <NewEmail email={me.email} onSent={(next) => { setMe({ ...me, next }); setDoing(null); }} onClose={() => setDoing(null)} />
            : <Button variant="outline" className="mt-3" onClick={() => setDoing("email")}>Change your email</Button>}
        </Part>

        <Part title="Password">
          {!me.password ? <p className="text-muted-foreground">You sign in with Google, so there&rsquo;s no password here.</p>
            : doing === "password" ? <NewPassword email={me.email} onClose={() => setDoing(null)} />
            : <Button variant="outline" onClick={() => setDoing("password")}>Change your password</Button>}
        </Part>

        <Part title="Sign out">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void signOut()}>Sign out here</Button>
            <Button variant="outline" onClick={() => void everywhere()}>Sign out on every device</Button>
          </div>
        </Part>

        <Part title="Delete your account">
          {isModOrAdmin ? <p className="text-muted-foreground">A staff account can&rsquo;t be deleted here.</p> : (
            <>
              <p className="text-muted-foreground">It&rsquo;s for good. We can&rsquo;t bring it back.</p>
              <Button variant="destructive" className="mt-3" onClick={() => setDoing("delete")}>Delete your account</Button>
            </>
          )}
        </Part>

        <p className="text-sm text-muted-foreground">Want a copy of your data? <Link to="/help" hash="contact" className="underline text-foreground">Write to us</Link>.</p>
      </div>
      <Dialog open={doing === "delete"} onOpenChange={(on) => { if (!on) setDoing(null); }}>
        <DialogContent className="sm:max-w-md">{doing === "delete" && <DeleteIt me={me} onClose={() => setDoing(null)} />}</DialogContent>
      </Dialog>
    </AppShell>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="title-section mb-2">{title}</h2>
    <div className="prism-panel rounded-xl border p-3 text-sm">{children}</div>
  </section>
);

function Field({ id, label, hint, ...input }: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div>
      <Label className="mb-1.5 block" htmlFor={id}>{label}</Label>
      <Input id={id} required {...input} />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A small form that says what went wrong under its fields. */
function Form({ yes, onYes, onClose, children, danger, ready = true }: { yes: string; onYes: () => Promise<string | null>; onClose: () => void; children: ReactNode; danger?: boolean; ready?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const wrong = await onYes().catch(() => "That didn't work. Check your connection and try again.");
    setProblem(wrong);
    setBusy(false);
  };
  return (
    <form onSubmit={go} className="mt-3 space-y-4 text-sm">
      {children}
      {problem && <p role="alert" className="text-destructive">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant={danger ? "destructive" : "default"} disabled={busy || !ready}>{busy ? "One moment…" : yes}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

function NewEmail({ email, onSent, onClose }: { email: string; onSent: (next: string) => void; onClose: () => void }) {
  const [next, setNext] = useState("");
  const [password, setPassword] = useState("");
  const save = async () => {
    const to = next.trim().toLowerCase();
    if (to === email.toLowerCase()) return "That's the email you have now.";
    const wrong = await wrongPassword(email, password);
    if (wrong) return wrong;
    const { error } = await supabase.auth.updateUser({ email: to }, { emailRedirectTo: `${window.location.origin}/account` });
    // Whether somebody else plays with that address is nobody's business, so it looks the same.
    if (error && error.code !== "email_exists") return error.message;
    toast.success("Check your email", { description: `Open the link we sent to ${to}. If your old address gets one too, open both.` });
    onSent(to);
    return null;
  };
  return (
    <Form yes="Send the link" onYes={save} onClose={onClose}>
      <Field id="new-email" label="New email" type="email" autoComplete="email" value={next} onChange={(e) => setNext(e.target.value)} hint="We send a link there. Your email changes once you open it." />
      <Field id="email-pw" label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </Form>
  );
}

function NewPassword({ email, onClose }: { email: string; onClose: () => void }) {
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [sent, setSent] = useState(false);
  const save = async () => {
    const wrong = await wrongPassword(email, now);
    if (wrong) return wrong;
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return error.message;
    // Someone who knew the old one is out as well.
    const { error: stayed } = await supabase.auth.signOut({ scope: "others" });
    toast.success("Your new password is saved", { description: stayed ? undefined : "Your other devices are signed out." });
    onClose();
    return null;
  };
  const forgot = async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + RESET_PATH });
    if (error) toast.error("That didn't send. Try again in a minute."); else setSent(true);
  };
  return (
    <Form yes="Save new password" onYes={save} onClose={onClose}>
      {/* So a password manager saves the new one under the right name. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <div>
        <Field id="pw-now" label="Your password now" type="password" autoComplete="current-password" value={now} onChange={(e) => setNow(e.target.value)} />
        {sent ? <p role="status" className="mt-2 text-muted-foreground">We&rsquo;ve sent you a link to choose a new one.</p>
          : <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => void forgot()}>Forgot it? Get a link by email</button>}
      </div>
      <Field id="pw-new" label="New password" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters. Your other devices get signed out." />
    </Form>
  );
}

const WORD = "delete";
function DeleteIt({ me, onClose }: { me: Me; onClose: () => void }) {
  const remove = useServerFn(deleteMyAccount), signOut = useSignOut();
  const [too, setToo] = useState(false);
  const [text, setText] = useState("");
  const go = async () => {
    if (me.password) {
      const wrong = await wrongPassword(me.email, text);
      if (wrong) return wrong;
    }
    const res = await remove({ data: { sure: true, keepShared: !too } });
    if (!res.ok) return res.error;
    await signOut({ gone: true });
    toast.success("Your account is deleted");
    return null;
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display">Delete your account?</DialogTitle>
        <DialogDescription>This happens right away and can&rsquo;t be undone.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <div>
          <h3 className="font-semibold">Gone for good</h3>
          <p className="text-muted-foreground">Your profile, messages, friends, badges, shards, games against the computer, and the pieces and games you didn&rsquo;t share. A weekly gift stops.</p>
        </div>
        <div>
          <h3 className="font-semibold">Stays, without your name</h3>
          <p className="text-muted-foreground">{too ? "Your posts, comments and finished online games." : "Your posts, comments and finished online games, and the pieces and games you shared."}</p>
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
          <Checkbox checked={too} onCheckedChange={(v) => setToo(v === true)} className="mt-0.5" />
          <span>Delete the pieces and games I shared too</span>
        </label>
      </div>
      <Form yes="Delete my account" danger ready={me.password ? !!text : text.trim().toLowerCase() === WORD} onYes={go} onClose={onClose}>
        {me.password
          ? <Field id="delete-pw" label="Your password" type="password" autoComplete="current-password" value={text} onChange={(e) => setText(e.target.value)} />
          : <Field id="delete-word" label={`Type "${WORD}" to go on`} autoComplete="off" autoCapitalize="none" value={text} onChange={(e) => setText(e.target.value)} />}
      </Form>
    </>
  );
}
