import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Bell, BellOff, Shuffle } from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  completeOnboarding, getMyProfile, isUsernameAvailable, saveConsent,
} from "@/lib/profile.functions";
import { forgetSignupChoices, readSignupChoices } from "@/lib/signup-choices";
import { safeRedirectFromSearch } from "@/lib/redirect-after-auth";
import { supabase } from "@/integrations/supabase/client";
import { suggestDisplayName, suggestUsername } from "@/lib/chess-names";
import { isReservedUsername, TOS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { AvatarUploader } from "@/components/AvatarUploader";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { PICTURE_LINE, SYMBOLS } from "@/lib/symbols";
import logoUrl from "@/assets/logo.webp";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Welcome · Prism Chess" }] }),
  component: OnboardingPage,
});

type Step = "consent" | "name" | "avatar" | "notify";
const STEPS: Step[] = ["consent", "name", "avatar", "notify"];

function OnboardingPage() {
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getMyProfile);
  const checkUsername = useServerFn(isUsernameAvailable);
  const complete = useServerFn(completeOnboarding);
  const recordConsent = useServerFn(saveConsent);

  const [step, setStep] = useState<Step>("consent");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  // Consent
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [agree, setAgree] = useState(false);
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [gameplay, setGameplay] = useState(true);

  // Identity
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [unameStatus, setUnameStatus] = useState<"idle" | "checking" | "ok" | "taken" | "invalid">("idle");

  // Avatar
  const [emojiAvatar, setEmojiAvatar] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  const push = usePushNotifications();

  const initial = useMemo(() => suggestUsername(), []);

  useEffect(() => {
    fetchProfile({})
      .then(async (p) => {
        if (p?.onboarded) {
          window.location.replace(safeRedirectFromSearch() ?? "/");
          return;
        }
        // Skip the first step for anyone who already answered it.
        if (p?.age_confirmed && p.tos_version === TOS_VERSION && p.privacy_version === PRIVACY_VERSION) {
          setIsOldEnough(true);
          setAgree(true);
          setEmailUpdates(!!p.marketing_opt_in);
          setStep("name");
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
            setIsOldEnough(true);
            setAgree(true);
            setEmailUpdates(choices.email_updates);
            setStep("name");
          }
        }
        const u = initial;
        setUsername(u);
        setDisplayName(suggestDisplayName(u));
        setLoaded(true);
      })
      .catch((e) => {
        toast.error(e.message);
        setLoaded(true);
      });
  }, [fetchProfile, initial, recordConsent]);

  // Live username availability check (debounced) once user reaches name step.
  useEffect(() => {
    if (step !== "name") return;
    const u = username.toLowerCase().trim();
    if (!/^[a-z0-9_]{3,24}$/.test(u)) { setUnameStatus("invalid"); return; }
    if (isReservedUsername(u)) { setUnameStatus("taken"); return; }
    setUnameStatus("checking");
    const t = setTimeout(() => {
      checkUsername({ data: { username: u } })
        .then((r) => setUnameStatus(r.available ? "ok" : "taken"))
        .catch(() => setUnameStatus("idle"));
    }, 400);
    return () => clearTimeout(t);
  }, [username, step, checkUsername]);

  const reroll = () => {
    const u = suggestUsername();
    setUsername(u);
    setDisplayName(suggestDisplayName(u));
  };

  const goNext = () => {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  };
  const goPrev = () => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  };

  const onConsentNext = async () => {
    if (!isOldEnough || !agree) return;
    setBusy(true);
    try {
      await recordConsent({
        data: {
          age_confirmed: true,
          tos_version: TOS_VERSION,
          privacy_version: PRIVACY_VERSION,
          email_updates: emailUpdates,
        },
      });
      goNext();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  };

  // Without this the terms page would have no way out but yes.
  const signOut = async () => {
    setBusy(true);
    forgetSignupChoices();
    await supabase.auth.signOut();
    window.location.replace("/");
  };

  const onNameNext = (e: React.FormEvent) => {
    e.preventDefault();
    const u = username.toLowerCase().trim();
    const d = displayName.trim();
    if (!u || !d) { toast.error("Please choose a name to continue."); return; }
    if (!/^[a-z0-9_]{3,24}$/.test(u)) {
      toast.error("Username: 3–24 lowercase letters, numbers, or underscores.");
      return;
    }
    if (isReservedUsername(u)) { toast.error("That username isn't available."); return; }
    if (unameStatus === "taken") { toast.error("That username is taken."); return; }
    setUsername(u); setDisplayName(d);
    goNext();
  };

  const onAvatarNext = () => goNext();

  const finish = async () => {
    setBusy(true);
    try {
      await complete({
        data: {
          username: username.toLowerCase().trim(),
          display_name: displayName.trim(),
          avatar: emojiAvatar,
          avatar_url: uploadedUrl,
          age_confirmed: true,
          tos_version: TOS_VERSION,
          privacy_version: PRIVACY_VERSION,
          marketing_opt_in: emailUpdates,
          community_updates_opt_in: emailUpdates,
          gameplay_notify_opt_in: gameplay,
        },
      });
      toast.success(`Welcome, ${displayName.trim()}!`);
      const redirect = safeRedirectFromSearch();
      if (redirect) {
        window.location.assign(redirect);
        return;
      }
      navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save profile");
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return <div className="min-h-dvh" />;
  }

  const stepIdx = STEPS.indexOf(step);

  return (
    <div className="min-h-dvh text-foreground flex flex-col">
      <main className="max-w-md w-full mx-auto px-4 py-8 flex-1">
        <div className="text-center mb-6">
          <img src={logoUrl} alt="Prism Chess" width={112} height={112} className="mx-auto h-28 w-28" />
          <h1 className="title-page mt-3">
            {step === "consent" && "Welcome to Prism Chess"}
            {step === "name" && "Pick your name"}
            {step === "avatar" && "Pick a picture"}
            {step === "notify" && "Notifications"}
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            {step === "consent" && "Two quick questions, then pick your name."}
            {step === "name" && "This is what other players see. Keep ours, change it, or shuffle."}
            {step === "avatar" && "Upload a photo, pick a symbol, or skip."}
            {step === "notify" && "We can tell you when it's your move."}
          </p>
          <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden>
            {STEPS.map((s, i) => (
              <span
                key={s}
                className={cn(
                  "h-1.5 w-6 rounded-full",
                  i < stepIdx ? "bg-primary/60" : i === stepIdx ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>
        </div>

        {step === "consent" && (
          <div className="space-y-4">
            <div className="prism-panel rounded-xl border divide-y">
              <label className="flex items-start gap-3 p-3 text-sm">
                <Checkbox checked={isOldEnough} onCheckedChange={(v) => setIsOldEnough(v === true)} className="mt-0.5" />
                <span>I&rsquo;m 13 or older.</span>
              </label>
              <label className="flex items-start gap-3 p-3 text-sm">
                <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
                <span>
                  I agree to the{" "}
                  <Link to="/terms" className="underline" target="_blank" rel="noreferrer">Terms</Link> and{" "}
                  <Link to="/privacy" className="underline" target="_blank" rel="noreferrer">Privacy Policy</Link>.
                </span>
              </label>
            </div>

            <label className="flex items-start gap-3 prism-panel rounded-xl border p-3 text-sm">
              <Checkbox checked={emailUpdates} onCheckedChange={(v) => setEmailUpdates(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Email me news about Prism Chess.</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  New pieces, games and features. Optional, and you can stop anytime.
                </span>
              </span>
            </label>

            <p className="text-xs text-muted-foreground">
              We&rsquo;ll email you about your account and your own requests. News only comes if you ask for it.
            </p>

            <Button onClick={onConsentNext} className="w-full" disabled={busy || !isOldEnough || !agree}>
              Continue
            </Button>
            <Button type="button" variant="ghost" onClick={signOut} className="w-full" disabled={busy}>
              Sign out and play without an account
            </Button>
          </div>
        )}

        {step === "name" && (
          <form onSubmit={onNameNext} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="dn">Display name</Label>
                <button
                  type="button"
                  onClick={reroll}
                  className="-my-2 inline-flex min-h-11 cursor-pointer items-center gap-1 px-1 text-sm text-muted-foreground hover:text-foreground"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Shuffle
                </button>
              </div>
              <Input
                id="dn"
                value={displayName}
                maxLength={60}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Violet Knight"
              />
            </div>
            <div>
              <Label htmlFor="un">Username</Label>
              <Input
                id="un"
                value={username}
                minLength={3}
                maxLength={24}
                pattern="[a-z0-9_]+"
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="lowercase, numbers, underscores"
                aria-invalid={unameStatus === "taken" || unameStatus === "invalid"}
              />
              <p className="text-xs mt-1 min-h-[1em]">
                {unameStatus === "checking" && <span className="text-muted-foreground">Checking…</span>}
                {unameStatus === "ok" && <span className="text-primary">That one is free.</span>}
                {unameStatus === "taken" && <span className="text-destructive">That username isn&rsquo;t available.</span>}
                {unameStatus === "invalid" && <span className="text-muted-foreground">3–24 lowercase letters, numbers, or underscores.</span>}
                {unameStatus === "idle" && <span className="text-muted-foreground">The name in your page&rsquo;s address.</span>}
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={goPrev} className="flex-1">Back</Button>
              <Button type="submit" className="flex-1" disabled={unameStatus === "taken" || unameStatus === "invalid"}>
                Continue
              </Button>
            </div>
          </form>
        )}

        {step === "avatar" && (
          <div className="space-y-6">
            <AvatarUploader
              value={uploadedUrl}
              previousPath={uploadedPath}
              onUploaded={({ path, signedUrl }) => {
                setUploadedPath(path);
                setUploadedUrl(signedUrl);
                setEmojiAvatar(null);
              }}
              onClear={() => { setUploadedUrl(null); setUploadedPath(null); }}
            />

            <div>
              <p className="mb-2 text-sm font-medium">Or pick a symbol</p>
              <div role="radiogroup" aria-label="Avatar symbol" className="grid grid-cols-6 gap-2">
                {SYMBOLS.map(({ sign: a, name }) => {
                  const selected = !uploadedUrl && emojiAvatar === a;
                  return (
                    <button
                      key={a}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={name}
                      onClick={() => {
                        setEmojiAvatar(selected ? null : a);
                        if (!selected) { setUploadedUrl(null); setUploadedPath(null); }
                      }}
                      className={cn(
                        "aspect-square rounded-lg border text-2xl flex items-center justify-center transition-colors",
                        selected
                          ? "prism-edge bg-primary/10"
                          : "border-border bg-card hover:bg-accent",
                      )}
                    >
                      <span aria-hidden>{a}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{PICTURE_LINE}</p>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={goPrev} className="flex-1">Back</Button>
              <Button type="button" className="flex-1" onClick={onAvatarNext}>
                {uploadedUrl || emojiAvatar ? "Continue" : "Skip for now"}
              </Button>
            </div>
          </div>
        )}

        {step === "notify" && (
          <div className="space-y-4">
            <label className="flex items-start gap-3 prism-panel rounded-xl border p-3 text-sm">
              <Checkbox checked={gameplay} onCheckedChange={(v) => setGameplay(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Tell me about my games.</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Your move, new games, friend requests and messages.
                </span>
              </span>
            </label>
            {!push.supported || push.isPreview ? (
              <div className="prism-panel rounded-xl border p-4 text-sm text-muted-foreground">
                This browser can&rsquo;t show notifications. You can turn them on later on another device.
              </div>
            ) : push.subscribed ? (
              <div className="prism-panel rounded-xl border p-4 text-sm flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                Notifications are on. You can change this anytime in Settings.
              </div>
            ) : push.permission === "denied" ? (
              <div className="prism-panel rounded-xl border p-4 text-sm text-muted-foreground">
                Your browser has blocked notifications for this site. You can re-enable them in your browser
                settings and turn them on later from Settings.
              </div>
            ) : (
              <div className="prism-panel rounded-xl border p-4 space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <Bell className="h-4 w-4 text-primary mt-0.5" />
                  <p>
                    Your phone or computer shows them even when the game is closed.
                  </p>
                </div>
                <Button
                  type="button"
                  className="w-full"
                  disabled={push.busy}
                  onClick={async () => {
                    try { await push.enable(); toast.success("Notifications enabled"); }
                    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't enable"); }
                  }}
                >
                  {push.busy ? "Asking your browser…" : "Turn on notifications"}
                </Button>
              </div>
            )}

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={goPrev} className="flex-1" disabled={busy}>Back</Button>
              <Button type="button" className="flex-1" disabled={busy} onClick={finish}>
                {busy ? "Saving…" : push.subscribed ? "Finish" : "Finish without them"}
              </Button>
            </div>
            {!push.subscribed && push.supported && !push.isPreview && (
              <p className="text-xs text-center text-muted-foreground inline-flex items-center justify-center gap-1 w-full">
                <BellOff className="h-3 w-3" /> You can turn notifications on later.
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
