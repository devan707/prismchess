import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Shuffle } from "@/components/icons";
import {
  completeOnboarding, getMyProfile, isUsernameAvailable, saveConsent,
} from "@/lib/profile.functions";
import { StayInTouchPage } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { forgetSignupChoices, readSignupChoices } from "@/lib/signup-choices";
import { safeRedirectFromSearch } from "@/lib/redirect-after-auth";
import { setUpDone } from "@/lib/social-store";
import { supabase } from "@/integrations/supabase/client";
import { suggestDisplayName, suggestFreeUsername, suggestUsername } from "@/lib/chess-names";
import { forgetFriend, friendCode } from "@/lib/friend-link";
import { FRIEND } from "@/lib/shards";
import { isReservedUsername, TOS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { setupProblem, validUsername, type NameStatus } from "@/lib/setup-check";
import logoUrl from "@/assets/logo.webp";
import { accountChanged } from "@/hooks/useAccountName";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Welcome · Prism Chess" }] }),
  component: OnboardingPage,
});

/** Everything an account needs, on one screen: a name, their age, the terms, and
 *  whether they want news. Then one question about notifications. A picture comes
 *  later, from the reminders or on the profile. */
function OnboardingPage() {
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getMyProfile);
  const checkUsername = useServerFn(isUsernameAvailable);
  const complete = useServerFn(completeOnboarding);
  const recordConsent = useServerFn(saveConsent);

  // The last step, once the account is there.
  const [asking, setAsking] = useState(false);
  const leave = useCallback(() => {
    const redirect = safeRedirectFromSearch();
    if (redirect) window.location.assign(redirect);
    else void navigate({ to: "/", replace: true });
  }, [navigate]);
  const touch = useStayInTouch("visit", asking, leave);
  // Nothing to ask on this device.
  useEffect(() => { if (asking && touch.known && !touch.offer) leave(); }, [asking, touch.known, touch.offer, leave]);

  const [loaded, setLoaded] = useState(false);
  /** Whose link brought them, when they opened the email on another device. */
  const fromLink = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Email sign-ups tick these on the sign-up form, and aren't asked twice.
  const [consentGiven, setConsentGiven] = useState(false);
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [agree, setAgree] = useState(false);
  const [emailUpdates, setEmailUpdates] = useState(false);

  // Ours to begin with, never the name on their Google account.
  const [username, setUsername] = useState(suggestUsername);
  const [displayName, setDisplayName] = useState(() => suggestDisplayName(username));
  const [status, setStatus] = useState<NameStatus>("idle");
  /** A free name to offer when theirs is taken. */
  const [spare, setSpare] = useState<string | null>(null);

  const isFree = useCallback((u: string) => checkUsername({ data: { username: u } }).then((r) => r.available), [checkUsername]);

  useEffect(() => {
    (async () => {
      const p = await fetchProfile({});
      const { data: me } = await supabase.auth.getUser(), code = me.user?.user_metadata?.friend_link;
      if (typeof code === "string" && /^[0-9a-f]{12}$/.test(code)) fromLink.current = code;
      if (p?.onboarded) {
        window.location.replace(safeRedirectFromSearch() ?? "/");
        return;
      }
      if (p?.age_confirmed && p.tos_version === TOS_VERSION && p.privacy_version === PRIVACY_VERSION) {
        setConsentGiven(true);
        setEmailUpdates(!!p.marketing_opt_in);
      } else {
        const { data } = await supabase.auth.getUser();
        const choices = readSignupChoices(data.user);
        if (choices) {
          await recordConsent({
            data: {
              age_confirmed: true,
              tos_version: TOS_VERSION,
              privacy_version: PRIVACY_VERSION,
              email_updates: choices.email_updates,
            },
          });
          forgetSignupChoices();
          setConsentGiven(true);
          setEmailUpdates(choices.email_updates);
        }
      }
      setLoaded(true);
    })().catch((e) => {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setLoaded(true);
    });
  }, [fetchProfile, recordConsent]);

  useEffect(() => {
    if (!loaded) return;
    const u = username.toLowerCase().trim();
    setSpare(null);
    if (!validUsername(u)) { setStatus("invalid"); return; }
    let alive = true;
    const taken = () => {
      if (!alive) return;
      setStatus("taken");
      suggestFreeUsername(isFree).then((s) => { if (alive) setSpare(s); }).catch(() => {});
    };
    if (isReservedUsername(u)) { taken(); return () => { alive = false; }; }
    setStatus("checking");
    const t = setTimeout(() => {
      isFree(u)
        .then((free) => { if (free) { if (alive) setStatus("ok"); } else taken(); })
        .catch(() => { if (alive) setStatus("idle"); });
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [username, loaded, isFree]);

  const shuffle = () => {
    const u = suggestUsername();
    setUsername(u);
    setDisplayName(suggestDisplayName(u));
  };

  // Without this the page would have no way out but yes.
  const signOut = async () => {
    setBusy(true);
    forgetSignupChoices();
    await supabase.auth.signOut();
    window.location.replace("/");
  };

  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || asking) return;
    const wrong = setupProblem({ displayName, username, status, consentGiven, isOldEnough, agree });
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    try {
      const { friend } = await complete({
        data: {
          friend: friendCode() ?? fromLink.current,
          username: username.toLowerCase().trim(),
          display_name: displayName.trim(),
          age_confirmed: true,
          tos_version: TOS_VERSION,
          privacy_version: PRIVACY_VERSION,
          marketing_opt_in: emailUpdates,
          community_updates_opt_in: emailUpdates,
        },
      });
      accountChanged();
      forgetFriend();
      toast.success(`Welcome, ${displayName.trim()}!`, friend ? { description: `Finish a game, and you and your friend get ${FRIEND.shards} shards each.`, duration: 8000 } : undefined);
      setUpDone();
      setAsking(true);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't save that. Please try again.");
      // Someone took it a moment ago: offer one that's free.
      if (err instanceof Error && /already taken/.test(err.message)) {
        setStatus("taken");
        suggestFreeUsername(isFree).then(setSpare).catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  };

  // What was wrong may be fixed by now.
  useEffect(() => setProblem(null), [displayName, username, isOldEnough, agree]);

  if (asking && touch.offer) return <StayInTouchPage touch={touch} />;
  if (!loaded) {
    return <div className="min-h-dvh" />;
  }

  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <div className="mb-5 text-center">
          <img src={logoUrl} alt="" width={80} height={80} className="mx-auto h-20 w-20" />
          <h1 className="title-page mt-2">Welcome to Prism Chess</h1>
          <p className="mt-1 text-sm text-muted-foreground">Here&rsquo;s a name to play under. Keep it, change it, or shuffle.</p>
        </div>

        <form onSubmit={finish} noValidate className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="dn">Display name</Label>
              <button
                type="button"
                onClick={shuffle}
                className="-my-2 inline-flex min-h-11 cursor-pointer items-center gap-1 px-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <Shuffle className="h-3.5 w-3.5" /> Shuffle
              </button>
            </div>
            <Input
              id="dn"
              value={displayName}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Violet Knight"
            />
          </div>
          <div>
            <Label htmlFor="un" className="mb-1.5 block">Username</Label>
            <Input
              id="un"
              value={username}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              placeholder="violet_knight"
              aria-describedby="un-note"
              aria-invalid={status === "taken" || status === "invalid"}
            />
            <p id="un-note" aria-live="polite" className="mt-1 min-h-4 text-xs text-muted-foreground">
              {status === "checking" && "Checking…"}
              {status === "ok" && "This one is free. It goes in your page's address."}
              {status === "idle" && "It goes in your page's address."}
              {status === "invalid" && "3 to 24 lowercase letters, numbers or underscores."}
              {status === "taken" && <span className="text-destructive">That username isn&rsquo;t available.</span>}
            </p>
            {status === "taken" && spare && (
              <Button type="button" size="sm" variant="secondary" className="mt-1 min-h-11" onClick={() => setUsername(spare)}>
                Use {spare}
              </Button>
            )}
          </div>

          {consentGiven ? (
            <p className="text-sm text-muted-foreground">
              You&rsquo;ve said you&rsquo;re 13 or older and accepted the{" "}
              <Link to="/terms" className="underline" target="_blank" rel="noreferrer">Terms</Link> and{" "}
              <Link to="/privacy" className="underline" target="_blank" rel="noreferrer">Privacy Policy</Link>.
            </p>
          ) : (
            <>
              <div className="prism-panel divide-y rounded-xl border">
                <label className="flex cursor-pointer items-start gap-3 p-3 text-sm">
                  <Checkbox checked={isOldEnough} onCheckedChange={(v) => setIsOldEnough(v === true)} className="mt-0.5" />
                  <span>I&rsquo;m 13 or older.</span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 p-3 text-sm">
                  <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
                  <span>
                    I agree to the{" "}
                    <Link to="/terms" className="underline" target="_blank" rel="noreferrer">Terms</Link> and{" "}
                    <Link to="/privacy" className="underline" target="_blank" rel="noreferrer">Privacy Policy</Link>.
                  </span>
                </label>
              </div>

              <label className="prism-panel flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm">
                <Checkbox checked={emailUpdates} onCheckedChange={(v) => setEmailUpdates(v === true)} className="mt-0.5" />
                <span>
                  <span className="font-medium">Email me news about Prism Chess.</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    New pieces, games and features. Optional, and you can stop anytime.
                  </span>
                </span>
              </label>

              <p className="text-xs text-muted-foreground">
                We&rsquo;ll email you about your account and your own requests. News only comes if you ask for it.
              </p>
            </>
          )}

          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <Button type="submit" className="w-full" disabled={busy || asking}>{busy || asking ? "Saving…" : "Finish"}</Button>
          <Button type="button" variant="ghost" onClick={signOut} className="w-full" disabled={busy}>
            Sign out and play without an account
          </Button>
        </form>
      </main>
    </div>
  );
}
