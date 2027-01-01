import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  getMyProfile, updateMyProfile, updateMyAvatar, updateNotificationPrefs,
} from "@/lib/profile.functions";
import { Bell, BellOff } from "@/components/icons";
import { PlayPrefsForm } from "@/components/chess/PlayPrefsForm";
import { DEFAULT_PREFS, loadDefaultPrefs, saveDefaultPrefs, type PlayPrefs } from "@/lib/play-prefs";
import { AvatarUploader } from "@/components/AvatarUploader";
import { SoundSettings } from "@/components/audio/SoundSettings";
import { LookSheet } from "@/components/looks/LookSheet";
import { ThemeChoice } from "@/components/shell/ThemeChoice";
import { LOOKS_LINE } from "@/components/looks/LooksPanel";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { setShowStats } from "@/lib/player-page.functions";
import { PieceAvatarPicker } from "@/components/profile/PieceAvatarPicker";
import { PICTURE_LINE, SYMBOLS } from "@/lib/symbols";
import { MessageEmailChoice } from "@/components/MessageEmailChoice";
import { TOS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { accountChanged } from "@/hooks/useAccountName";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Your profile · Prism Chess" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const fetchProfile = useServerFn(getMyProfile);
  const update = useServerFn(updateMyProfile);
  const updateAvatar = useServerFn(updateMyAvatar);
  const updatePrefsFn = useServerFn(updateNotificationPrefs);
  const saveShowStats = useServerFn(setShowStats);

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState<PlayPrefs>(DEFAULT_PREFS);
  const [emojiAvatar, setEmojiAvatar] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [playEmails, setPlayEmails] = useState(false);
  const [turnEmails, setTurnEmails] = useState(false);
  const [answerEmails, setAnswerEmails] = useState(true);
  const [savedUsername, setSavedUsername] = useState<string | null>(null);
  const [showStats, setShowStatsState] = useState(true);
  const [gameplay, setGameplay] = useState(true);
  const [tosShown, setTosShown] = useState<string | null>(null);
  const push = usePushNotifications();

  useEffect(() => {
    fetchProfile({}).then((p) => {
      if (p) {
        setUsername(p.username);
        setDisplayName(p.display_name ?? p.username);
        setEmojiAvatar(p.avatar ?? null);
        setAvatarUrl(p.avatar_url ?? null);
        setEmailUpdates(!!p.marketing_opt_in || !!p.community_updates_opt_in);
        setPlayEmails(!!p.play_email_opt_in);
        setTurnEmails(!!(p as { turn_email_opt_in?: boolean }).turn_email_opt_in);
        setAnswerEmails(p.answer_email_opt_in !== false);
        setShowStatsState(p.show_stats !== false);
        setSavedUsername(p.username ?? null);
        setGameplay(p.gameplay_notify_opt_in !== false);
        setTosShown(p.tos_version ?? null);
      }
    }).catch((e) => toast.error(e.message));
    setPrefs(loadDefaultPrefs());
  }, [fetchProfile]);

  const updatePrefs = (next: PlayPrefs) => { setPrefs(next); saveDefaultPrefs(next); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error("Your display name needs at least one letter.");
      return;
    }
    setBusy(true);
    try {
      await update({ data: { username: username.toLowerCase().trim(), display_name: displayName.trim() } });
      accountChanged();
      toast.success("Profile saved");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  };

  const saveEmojiAvatar = async (a: string | null) => {
    setEmojiAvatar(a);
    if (a) setAvatarUrl(null);
    try {
      await updateAvatar({ data: { avatar: a, avatar_url: a ? null : avatarUrl } });
      accountChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save avatar");
    }
  };

  const toggleGameplay = async (value: boolean) => {
    setGameplay(value);
    try {
      await updatePrefsFn({ data: { gameplay_notify_opt_in: value } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const toggleShowStats = async (value: boolean) => {
    setShowStatsState(value);
    try {
      await saveShowStats({ data: { show: value } });
    } catch (err) {
      setShowStatsState(!value);
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const toggleTurnEmails = async (value: boolean) => {
    setTurnEmails(value);
    try {
      await updatePrefsFn({ data: { turn_email_opt_in: value } });
    } catch (err) {
      setTurnEmails(!value);
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const togglePlayEmails = async (value: boolean) => {
    setPlayEmails(value);
    try {
      await updatePrefsFn({ data: { play_email_opt_in: value } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const toggleAnswerEmails = async (value: boolean) => {
    setAnswerEmails(value);
    try {
      await updatePrefsFn({ data: { answer_email_opt_in: value } });
    } catch (err) {
      setAnswerEmails(!value);
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const toggleEmailUpdates = async (value: boolean) => {
    setEmailUpdates(value);
    try {
      await updatePrefsFn({ data: { marketing_opt_in: value, community_updates_opt_in: value } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  return (
    <AppShell title="Your profile" back="/more" intro="This is how other players see you." width="narrow">
      <div>

        <section className="mb-8">
          <h2 className="title-section mb-3">Avatar</h2>
          <AvatarUploader
            value={avatarUrl}
            picked={emojiAvatar}
            onUploaded={async ({ path: _path, signedUrl }) => {
              setAvatarUrl(signedUrl);
              setEmojiAvatar(null);
              try { await updateAvatar({ data: { avatar: null, avatar_url: signedUrl } }); accountChanged(); }
              catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save"); }
            }}
            onClear={async () => {
              setAvatarUrl(null);
              try { await updateAvatar({ data: { avatar_url: null } }); accountChanged(); }
              catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save"); }
            }}
          />
          <p className="mb-2 mt-4 text-sm text-muted-foreground">Or pick a symbol</p>
          <div role="radiogroup" aria-label="Avatar symbol" className="grid grid-cols-6 gap-2">
            {SYMBOLS.map(({ sign: a, name }) => {
              const selected = !avatarUrl && emojiAvatar === a;
              return (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={name}
                  onClick={() => saveEmojiAvatar(selected ? null : a)}
                  className="pick aspect-square px-0 text-xl"
                >
                  <span aria-hidden>{a}</span>
                </button>
              );
            })}
          </div>
          <p className="mb-2 mt-4 text-sm text-muted-foreground">Or pick a piece</p>
          <PieceAvatarPicker value={avatarUrl ? null : emojiAvatar} onPick={(a) => void saveEmojiAvatar(a)} />
          <p className="mt-3 text-xs text-muted-foreground">{PICTURE_LINE}</p>
        </section>

        <form onSubmit={save} className="space-y-4">
          <div>
            <Label htmlFor="dn">Display name</Label>
            <Input id="dn" value={displayName} maxLength={60} required onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="un">Username</Label>
            <Input
              id="un"
              value={username}
              required
              minLength={3}
              maxLength={24}
              pattern="[a-z0-9_]+"
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
            />
            <p className="text-xs text-muted-foreground mt-1">Lowercase letters, numbers, and underscores. Must be unique.</p>
          </div>
          <Button type="submit" disabled={busy}>Save profile</Button>
        </form>

        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="title-section">Your page</h2>
            {savedUsername && (
              <Link to="/u/$username" params={{ username: savedUsername }} className="text-sm underline">See your page</Link>
            )}
          </div>
          <label className="flex items-start gap-3 prism-panel rounded-xl border p-3 text-sm">
            <Checkbox checked={showStats} onCheckedChange={(v) => toggleShowStats(v === true)} className="mt-0.5" />
            <span>
              <span className="font-medium">Show my stats to other players</span>
              <span className="block text-xs text-muted-foreground mt-0.5">Games played, won and drawn, and your place on the leaderboards.</span>
            </span>
          </label>
        </section>

        <section className="mt-10">
          <h2 className="title-section mb-3">Notifications &amp; email</h2>
          <div className="prism-panel rounded-xl border divide-y">
            <label className="flex items-start gap-3 p-3 text-sm">
              <Checkbox checked={gameplay} onCheckedChange={(v) => toggleGameplay(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Gameplay events</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Your move, challenge accepted, friend requests, direct messages, a full chest.
                </span>
              </span>
            </label>
            <MessageEmailChoice className="p-3" />
            <label className="flex items-start gap-3 p-3 text-sm">
              <Checkbox checked={answerEmails} onCheckedChange={(v) => toggleAnswerEmails(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Email me answers from Prism Chess</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  When you asked for something or wrote to us.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 p-3 text-sm">
              <Checkbox checked={emailUpdates} onCheckedChange={(v) => toggleEmailUpdates(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Email me about Prism Chess</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  New pieces, games and features.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 p-3 text-sm">
              <Checkbox checked={turnEmails} onCheckedChange={(v) => toggleTurnEmails(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Email me when it&rsquo;s my move</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  In games with 3 days a move, and when someone challenges you.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3 p-3 text-sm">
              <Checkbox checked={playEmails} onCheckedChange={(v) => togglePlayEmails(v === true)} className="mt-0.5" />
              <span>
                <span className="font-medium">Email me when people play what I share</span>
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Your public pieces and games. Once a day at most.
                </span>
              </span>
            </label>
          </div>

          <div className="mt-4 prism-panel rounded-xl border p-3 flex items-center justify-between gap-2">
            <div className="text-sm">
              <div className="font-medium flex items-center gap-2">
                {push.subscribed ? <Bell className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4 text-muted-foreground" />}
                Browser push notifications
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {push.isPreview
                  ? "Available in the published app only."
                  : !push.supported
                    ? "Not supported on this device."
                    : push.permission === "denied"
                      ? "Blocked by your browser. Enable in browser settings to use."
                      : push.subscribed
                        ? "On. You'll get the gameplay alerts you chose."
                        : "Off. Turn it on to get gameplay alerts on this device."}
              </div>
            </div>
            {push.supported && !push.isPreview && push.permission !== "denied" && (
              <Button
                type="button"
                variant={push.subscribed ? "outline" : "default"}
                disabled={push.busy}
                onClick={async () => {
                  try {
                    if (push.subscribed) { await push.disable(); toast.success("Notifications off"); }
                    else { await push.enable(); toast.success("Notifications on"); }
                  } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't update"); }
                }}
              >
                {push.busy ? "…" : push.subscribed ? "Turn off" : "Turn on"}
              </Button>
            )}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="title-section mb-1">Default game settings</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Used as the starting values when you begin a new game against the computer. You can still change them per game.
          </p>
          <PlayPrefsForm value={prefs} onChange={updatePrefs} />
          <p className="text-xs text-muted-foreground mt-2">Saved automatically.</p>
        </section>

        <section className="mt-10">
          <h2 className="title-section mb-1">Looks</h2>
          <p className="mb-3 text-sm text-muted-foreground">{LOOKS_LINE}</p>
          <LookSheet trigger={<Button variant="outline">Choose a look</Button>} />
          <h3 className="title-card mb-2 mt-5">Background</h3>
          <div className="max-w-xs">
            <ThemeChoice />
          </div>
        </section>

        <section className="mt-10 max-w-md">
          <h2 className="title-section mb-2">Sound</h2>
          <SoundSettings />
        </section>

        <section className="mt-10">
          <h2 className="title-section mb-1">Account</h2>
          <p className="mb-3 text-sm text-muted-foreground">Your email, your password, signing out and deleting your account.</p>
          <Button asChild variant="outline"><Link to="/account">Go to your account</Link></Button>
        </section>

        <section className="mt-10">
          <h2 className="title-section mb-2">Legal</h2>
          <div className="prism-panel rounded-xl border p-3 text-sm space-y-1">
            <p>
              <Link to="/terms" className="underline">Terms of Service</Link>
              {" · "}
              <Link to="/privacy" className="underline">Privacy Policy</Link>
            </p>
            <p className="text-xs text-muted-foreground">
              You accepted Terms v{tosShown ?? TOS_VERSION}. Current versions: Terms v{TOS_VERSION}, Privacy v{PRIVACY_VERSION}.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
