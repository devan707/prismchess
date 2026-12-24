import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { noteEmailAsked } from "@/lib/email-ask";
import { PRIVACY_VERSION, TOS_VERSION } from "@/lib/legal";
import { saveConsent, updateNotificationPrefs } from "@/lib/profile.functions";

const SENT_KEY = "pc:sentToSetup";

/** True once per visit, so someone who leaves the setup page isn't sent back. */
function firstTimeThisVisit(): boolean {
  try {
    if (sessionStorage.getItem(SENT_KEY)) return false;
    sessionStorage.setItem(SENT_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** What a signed-in player still has to answer. An unfinished account goes to
 *  setup, which asks about age, terms and email. A finished one that was never
 *  asked about news gets that question once. */
export function AccountPrompts() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.href });
  const [prompt, setPrompt] = useState<"setup" | "news" | null>(null);
  const [ageKnown, setAgeKnown] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session || data.session.user.is_anonymous) return;
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (cancelled || !profile) return;
      if (profile.onboarded === false) {
        setPrompt("setup");
        if (firstTimeThisVisit()) navigate({ to: "/onboarding", search: { redirect: path } as never });
      } else if (!profile.email_choice_at) {
        setAgeKnown(!!profile.age_confirmed);
        setPrompt("news");
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (prompt === "news") return <NewsQuestion ageKnown={ageKnown} onDone={() => setPrompt(null)} />;
  if (prompt !== "setup") return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-3 prism-panel rounded-lg border p-3 text-sm">
      <span>Pick your player name and finish your account.</span>
      <Link to="/onboarding" search={{ redirect: path } as never} className="shrink-0 font-medium underline">
        Finish setup
      </Link>
    </div>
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
