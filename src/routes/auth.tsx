import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { SLOGAN } from "@/lib/slogan";
import logoUrl from "@/assets/logo.webp";
import { AppShell } from "@/components/shell/AppShell";
import { RESET_PATH } from "@/lib/password-reset";
import { safeRedirectFromSearch, withRedirect } from "@/lib/redirect-after-auth";
import { friendCode } from "@/lib/friend-link";
import { forgetSignupChoices, rememberSignupChoices, type SignupChoices } from "@/lib/signup-choices";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in · Prism Chess" },
      { name: "description", content: "Sign in or create an account to join the Prism Chess community." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.search).has("join") ? "signup" : "signin"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [emailUpdates, setEmailUpdates] = useState(false);
  const canSignUp = isOldEnough && agreed;
  const [redirectTo] = useState<string | null>(() => safeRedirectFromSearch());
  // Asking for a link to choose a new password, and the address it went to.
  const [forgot, setForgot] = useState(() => new URLSearchParams(window.location.search).has("forgot"));
  const [sentTo, setSentTo] = useState<string | null>(null);

  /** Where the link to confirm a new account went. */
  const [confirmAt, setConfirmAt] = useState<string | null>(null);
  const pieceWaits = !!redirectTo?.startsWith("/pieces/");

  const signupChoices = (): SignupChoices => ({
    age_confirmed: true,
    terms_accepted: true,
    email_updates: emailUpdates,
  });

  const goAfterSignIn = async () => {
    // Google makes the account on first sign-in, so a "sign in" can be a new
    // player who still has to confirm their age and pick a name.
    const { data: profile } = await supabase.rpc("get_my_profile");
    if (profile?.onboarded === false) {
      goAfterSignUp();
      return;
    }
    forgetSignupChoices();
    if (redirectTo) {
      window.location.assign(redirectTo);
      return;
    }
    navigate({ to: "/", replace: true });
  };
  const goAfterSignUp = () => {
    navigate({ to: "/onboarding", search: (redirectTo ? { redirect: redirectTo } : {}) as never });
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      // A guest has a session but no account yet, so let them sign in or up.
      if (data.user && !data.user.is_anonymous) goAfterSignIn();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Welcome back!");
    goAfterSignIn();
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + RESET_PATH,
    });
    setBusy(false);
    // Some errors only happen when the address has an account, so none of them are
    // shown: that would tell a stranger who plays here. Being offline is different.
    if (error && !error.status) return toast.error("That didn't send. Check your connection and try again.");
    setSentTo(email);
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSignUp) return;
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin + withRedirect("/auth", redirectTo),
        data: { signup_choices: signupChoices(), friend_link: friendCode() ?? undefined },
      },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!data.session) {
      setConfirmAt(email);
      window.scrollTo({ top: 0 });
      return;
    }
    toast.success("Account created! Let's finish setting up.");
    goAfterSignUp();
  };

  const google = async () => {
    // A new player ticks the boxes on the setup page, unless they did here.
    if (tab === "signup" && canSignUp) rememberSignupChoices(signupChoices());
    else forgetSignupChoices();
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      // Back to this page, which sends new players on to setup.
      redirect_uri: window.location.origin + withRedirect("/auth", redirectTo),
    });
    if (result.error) {
      setBusy(false);
      toast.error(result.error.message ?? "Google sign-in failed");
      return;
    }
    if (result.redirected) return;
    goAfterSignIn();
  };

  const consentRows = (
    <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
      <label htmlFor="age-u" className="flex items-start gap-2">
        <Checkbox id="age-u" checked={isOldEnough} onCheckedChange={(v) => setIsOldEnough(v === true)} className="mt-0.5" />
        <span>I&rsquo;m 13 or older.</span>
      </label>
      <label htmlFor="agree-u" className="flex items-start gap-2">
        <Checkbox id="agree-u" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
        <span>
          I agree to the{" "}
          <Link to="/terms" className="underline text-foreground">Terms</Link>
          {" "}and{" "}
          <Link to="/privacy" className="underline text-foreground">Privacy Policy</Link>.
        </span>
      </label>
      <label htmlFor="emails-u" className="flex items-start gap-2">
        <Checkbox id="emails-u" checked={emailUpdates} onCheckedChange={(v) => setEmailUpdates(v === true)} className="mt-0.5" />
        <span>Email me news about new pieces, games and features. Optional, and you can stop anytime.</span>
      </label>
      <p>We&rsquo;ll email you about your account and your own requests. News only comes if you ask for it.</p>
    </div>
  );

  return (
    <AppShell title={tab === "signup" ? "Create an account" : "Sign in"} back="/" width="narrow" actions={<span />}>
        <div className="mb-5 text-center">
          <img src={logoUrl} alt="" width={112} height={112} className="mx-auto h-28 w-28" />
          <p className="mt-1 font-display text-xl font-bold">{SLOGAN}</p>
          <p className="mt-1 text-sm text-muted-foreground">Save your games, play friends, and share what you make.</p>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create an account</TabsTrigger>
          </TabsList>

          {!forgot && !(confirmAt && tab === "signup") && (
            <>
              <Button variant="outline" className="mt-4 h-12 w-full text-base font-semibold" onClick={google} disabled={busy}>Continue with Google</Button>
              <div className="my-4 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with your email</div>
            </>
          )}

          <TabsContent value="signin">
            {forgot ? (
              sentTo ? (
                <div className="space-y-4" role="status">
                  <p className="text-sm">
                    If <span className="break-all font-medium">{sentTo}</span> has an account, we&rsquo;ve sent it a link to choose a new password.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    It can take a few minutes, and it may land in spam. Still nothing?{" "}
                    <Link to="/help" hash="contact" className="underline text-foreground">Write to us</Link>.
                  </p>
                  <Button type="button" variant="outline" className="w-full" onClick={() => { setForgot(false); setSentTo(null); }}>Back to sign in</Button>
                </div>
              ) : (
                <form onSubmit={sendReset} className="space-y-4">
                  <p className="text-sm text-muted-foreground">Enter your email and we&rsquo;ll send you a link to choose a new password.</p>
                  <div>
                    <Label className="mb-1.5 block" htmlFor="email-f">Email</Label>
                    <Input id="email-f" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>Send the link</Button>
                  <Button type="button" variant="ghost" className="w-full" onClick={() => setForgot(false)}>Back to sign in</Button>
                </form>
              )
            ) : (
            <form onSubmit={signIn} className="space-y-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="email-i">Email</Label>
                <Input id="email-i" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="pw-i">Password</Label>
                <Input id="pw-i" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>Sign in</Button>
              <button type="button" onClick={() => setForgot(true)} className="mx-auto flex min-h-11 items-center text-sm text-muted-foreground underline hover:text-foreground">
                Forgot password?
              </button>
            </form>
            )}
          </TabsContent>

          <TabsContent value="signup">
            {confirmAt ? (
              <div className="space-y-4" role="status">
                <h2 className="title-card">Check your email</h2>
                <p className="text-[0.95rem]">We&rsquo;ve sent a link to <span className="break-all font-medium">{confirmAt}</span>. Open it to finish your account.{pieceWaits && " Your piece waits in this browser."}</p>
                <p className="text-sm text-muted-foreground">Did it open somewhere else? Come back here and sign in, and you carry on where you were. It may land in spam.</p>
                <Button type="button" className="w-full" onClick={() => { setConfirmAt(null); setTab("signin"); }}>I&rsquo;ve opened it, sign in</Button>
                <button type="button" onClick={() => setConfirmAt(null)} className="mx-auto flex min-h-11 items-center text-sm text-muted-foreground underline hover:text-foreground">Use another email</button>
              </div>
            ) : (
            <form onSubmit={signUp} className="space-y-4">
              <div>
                <Label className="mb-1.5 block" htmlFor="email-u">Email</Label>
                <Input id="email-u" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label className="mb-1.5 block" htmlFor="pw-u">Password</Label>
                <Input id="pw-u" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
                <p className="text-xs text-muted-foreground mt-1">At least 8 characters. We check against leaked-password lists.</p>
              </div>
              {consentRows}
              <Button type="submit" className="w-full" disabled={busy || !canSignUp}>Create account</Button>
            </form>
            )}
          </TabsContent>
        </Tabs>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link to="/terms" className="underline">Terms</Link>
          {" · "}
          <Link to="/privacy" className="underline">Privacy</Link>
        </p>
    </AppShell>
  );
}
