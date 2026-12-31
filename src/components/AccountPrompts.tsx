import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { noteEmailAsked } from "@/lib/email-ask";
import { PRIVACY_VERSION, TOS_VERSION } from "@/lib/legal";
import { StayInTouchBox } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { keepPushWorking } from "@/lib/push-device";
import { saveTerms } from "@/lib/save-terms";
import { useSocial } from "@/lib/social-store";
import { acceptTerms, saveConsent, updateNotificationPrefs } from "@/lib/profile.functions";

const SENT_KEY = "pc:sentToSetup";
const TERMS_KEY = `pc:termsShown:${TOS_VERSION}:${PRIVACY_VERSION}`;

/** True once per visit, so nobody is sent back to setup or asked again after closing. */
function firstTimeThisVisit(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

function shownThisVisit(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** What a signed-in player still has to answer. An account without a chosen name
 *  goes to setup once a visit. (TermsGate handles one that never accepted the terms.)
 *  A finished one accepts new terms when they change. A finished one that was never
 *  asked about news gets that question once. */
export function AccountPrompts() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.href });
  // Undefined until we know, so nothing else speaks first.
  const [prompt, setPrompt] = useState<"setup" | "terms" | "news" | null | undefined>();
  // Right after signing in to say something, the comments they came back to come first.
  const { sheet, sharing, mine, rating } = useSocial();
  // Notifications are only for an account that is finished and has nothing more important to answer.
  const [ready, setReady] = useState(false);
  const settled = ready && (prompt === "news" || prompt === null);
  const touch = useStayInTouch("visit", settled, () => promptClosed("notify"));
  const [ageKnown, setAgeKnown] = useState(true);
  /** Which terms they said yes to last. */
  const [had, setHad] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const nothing = () => { if (!cancelled) setPrompt((p) => p ?? null); };
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session || data.session.user.is_anonymous) return;
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (cancelled || !profile) return;
      if (profile.onboarded) {
        setReady(true);
        void keepPushWorking(data.session.user.id).catch(() => { /* tomorrow again */ });
      }
      if (profile.onboarded === false) {
        if (!profile.tos_accepted_at) return; // TermsGate is already on its way there.
        setPrompt("setup");
        if (firstTimeThisVisit(SENT_KEY)) navigate({ to: "/onboarding", search: { redirect: path } as never });
      } else if (profile.tos_version !== TOS_VERSION || profile.privacy_version !== PRIVACY_VERSION) {
        setHad(profile.tos_version);
        if (firstTimeThisVisit(TERMS_KEY)) setPrompt("terms");
      } else if (!profile.email_choice_at && !shownThisVisit(TERMS_KEY)) {
        setAgeKnown(!!profile.age_confirmed);
        setPrompt("news");
      }
    })().then(nothing, nothing);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wants = (p: "setup" | "terms" | "news") => (prompt === undefined ? null : prompt === p);
  const setup = usePromptTurn("setup", wants("setup"));
  const terms = usePromptTurn("terms", wants("terms"));
  const over = !!sheet || !!sharing || !!mine || !!rating;
  const notify = usePromptTurn("notify", !settled ? (prompt === undefined ? null : false) : touch.offer ? (over ? null : true) : touch.known ? false : null);
  const news = usePromptTurn("news", wants("news"));
  const done = (p: "terms" | "news") => () => { promptClosed(p); setPrompt(null); };

  if (terms) return <TermsUpdate had={had} onDone={done("terms")} />;
  if (notify) return <StayInTouchBox touch={touch} />;
  if (news) return <NewsQuestion ageKnown={ageKnown} onDone={done("news")} />;
  if (!setup) return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 prism-panel rounded-lg border p-3 text-sm">
      <span>Pick your player name and finish your account.</span>
      <Link to="/onboarding" search={{ redirect: path } as never} className="shrink-0 font-medium underline">
        Finish setup
      </Link>
    </div>
  );
}

/** Closing it with the cross, without accepting, is fine for now. It comes back on the next visit.
 *  A tap beside it does nothing: right under Accept, that looked like a yes and saved nothing. */
function TermsUpdate({ had, onDone }: { had: string | null; onDone: () => void }) {
  const accept = useServerFn(acceptTerms);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const onAccept = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await saveTerms({ tos_version: TOS_VERSION, privacy_version: PRIVACY_VERSION }, (data, signal) => accept({ data, signal }), () => supabase.auth.refreshSession());
      onDone();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onDone(); }}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="font-display">Our terms have been updated</DialogTitle>
          <DialogDescription>
            You can read the{" "}
            <Link to="/terms" target="_blank" rel="noreferrer" className="underline">Terms</Link> and{" "}
            <Link to="/privacy" target="_blank" rel="noreferrer" className="underline">Privacy Policy</Link>.
            They now say that we can change what things cost in shards, and that no price will more than double within 12 months.
            {(had ?? "") < "2026-12-28" && " They also say how to report copied work and what happens then, that we close the accounts of players who keep copying, and that California law applies."}
            {(had ?? "") < "2026-12-25" && " They also say we may email you about your account and your requests, that sexual content of any kind is not allowed, and that uploaded pictures are checked automatically."}
          </DialogDescription>
        </DialogHeader>
        {failed && <p role="alert" className="text-sm text-destructive">Couldn't save that. Please try again.</p>}
        <Button onClick={onAccept} disabled={busy}>Accept</Button>
      </DialogContent>
    </Dialog>
  );
}

/** Asked once. Closing it any way counts as no. */
export function NewsQuestion({ ageKnown, onDone }: { ageKnown: boolean; onDone: () => void }) {
  const savePrefs = useServerFn(updateNotificationPrefs);
  const recordConsent = useServerFn(saveConsent);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const answer = async (yes: boolean) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (yes && !ageKnown) {
        await recordConsent({
          data: { age_confirmed: true, tos_version: TOS_VERSION, privacy_version: PRIVACY_VERSION, email_updates: true },
        });
      } else {
        await savePrefs({ data: { marketing_opt_in: yes, community_updates_opt_in: yes } });
      }
      noteEmailAsked();
      onDone();
    } catch {
      // A no can simply be asked again next time. A yes shouldn't get lost.
      if (!yes) onDone();
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void answer(false); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Want news about Prism Chess by email?</DialogTitle>
          <DialogDescription>New pieces, games and features. You can stop anytime.</DialogDescription>
        </DialogHeader>
        {!ageKnown && (
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
            <span>
              I'm 13 or older, and I agree to the <Link to="/terms" className="underline">Terms</Link> and{" "}
              <Link to="/privacy" className="underline">Privacy Policy</Link>.
            </span>
          </label>
        )}
        {failed && <p role="alert" className="text-sm text-destructive">Couldn't save that. Please try again.</p>}
        <div className="flex gap-2">
          <Button onClick={() => answer(true)} disabled={busy || (!ageKnown && !agreed)}>Yes, email me</Button>
          <Button variant="outline" onClick={() => answer(false)} disabled={busy}>No thanks</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
