import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { doneResetting, resettingFor } from "@/lib/password-reset";

/** Where the link in a "Forgot password" email leads. */
export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [{ title: "Choose a new password · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // undefined while looking, null when there's no working link.
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const user = data.session?.user;
      setEmail(user && user.id === resettingFor() ? (user.email ?? "") : null);
    }, () => { if (!cancelled) setEmail(null); });
    return () => { cancelled = true; };
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    // Another tab may have signed in to a different account since this page opened.
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== resettingFor()) {
      setBusy(false);
      setEmail(null);
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error(error.message);
    doneResetting();
    toast.success("Your new password is saved, and you're signed in.");
    navigate({ to: "/", replace: true });
  };

  return (
    <AppShell title="Choose a new password" back="/auth" width="narrow" prompts={false} actions={<span />}>
      {email === null && (
        <EmptyState art="lost" title="This link doesn't work anymore" line="Reset links work once, and only for a while. Ask for a new one and use the newest email.">
          <Button asChild><Link to="/auth" search={{ forgot: true } as never}>Get a new link</Link></Button>
        </EmptyState>
      )}
      {typeof email === "string" && (
        <form onSubmit={save} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {email ? <>For <span className="break-all text-foreground">{email}</span></> : "For your account"}
          </p>
          {/* So a password manager saves the new password under the right name. */}
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <div>
            <Label className="mb-1.5 block" htmlFor="pw-new">New password</Label>
            <Input id="pw-new" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">At least 8 characters. We check against leaked-password lists.</p>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>Save new password</Button>
        </form>
      )}
    </AppShell>
  );
}
