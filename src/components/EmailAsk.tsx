import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { noteEmailAsked, noteEmailGiven, type EmailAskAudience } from "@/lib/email-ask";
import { joinEmailList } from "@/lib/player-email.functions";
import { updateNotificationPrefs } from "@/lib/profile.functions";

/** The email question itself. Nothing is ticked for them. */
export function EmailAsk({ audience, onClose, title }: {
  audience: EmailAskAudience;
  onClose: () => void;
  /** One thing to hear about, in place of the usual question. A player then
   *  answers with the button alone. */
  title?: string;
}) {
  const savePrefs = useServerFn(updateNotificationPrefs);
  const join = useServerFn(joinEmailList);
  const [plays, setPlays] = useState(false);
  const [news, setNews] = useState(!!title);
  const [oldEnough, setOldEnough] = useState(false);
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"asking" | "busy" | "done">("asking");
  const [confirmLater, setConfirmLater] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPlayer = audience === "player";

  useEffect(noteEmailAsked, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      if (isPlayer) {
        // Only ever turns things on, so an empty box never undoes an earlier yes.
        await savePrefs({
          data: {
            ...(plays ? { play_email_opt_in: true } : {}),
            ...(news ? { marketing_opt_in: true, community_updates_opt_in: true } : {}),
          },
        });
      } else {
        const { sent } = await join({ data: { email, age_confirmed: true, website } });
        setConfirmLater(!sent);
      }
      noteEmailGiven();
      setState("done");
    } catch (err) {
      const text = err instanceof Error ? err.message : "";
      setError(text && !text.startsWith("[") ? text : "That email doesn't look right.");
      setState("asking");
    }
  };

  if (state === "done") {
    return (
      <div className="space-y-3 text-sm" role="status">
        <p>
          {isPlayer ? "Done. You can change this on your profile."
            : confirmLater ? "Saved. We'll email you a link to confirm before we send anything else."
            : "Check your email and press the link to confirm."}
        </p>
        <Button size="sm" onClick={onClose}>Close</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-left text-sm">
      <div>
        <p className="font-display text-base font-semibold">
          {title ?? (isPlayer ? "Want to know when someone plays your piece?" : "Want to hear about new pieces?")}
        </p>
        <p className="mt-1 text-muted-foreground">
          {title && isPlayer ? "We'll write to your account email. You'll get the occasional update about new pieces and features too."
            : isPlayer ? "We'll write to your account email." : "Leave your email and we'll write when there's something new to play."}
        </p>
      </div>
      {isPlayer ? !title && (
        <>
          <Choice checked={plays} onChange={setPlays}>
            Tell me when people play a piece or game I shared. Once a day at most.
          </Choice>
          <Choice checked={news} onChange={setNews}>
            Send me the occasional update about new pieces and features.
          </Choice>
        </>
      ) : (
        <>
          <Input
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            aria-label="Your email"
            placeholder="Your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          <Choice checked={oldEnough} onChange={setOldEnough}>I'm 13 or older.</Choice>
        </>
      )}
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={state === "busy" || (isPlayer ? !plays && !news : !oldEnough || !email)}>
          Email me
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>No thanks</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Stop anytime. <Link to="/privacy" className="underline">Privacy</Link>
      </p>
    </form>
  );
}

function Choice({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
      <span>{children}</span>
    </label>
  );
}
