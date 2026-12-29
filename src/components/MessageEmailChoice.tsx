import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { getMyProfile, updateNotificationPrefs } from "@/lib/profile.functions";

/** Off until someone asks for it: players agreed to emails about their own
 *  requests, not about other players' messages. */
export function MessageEmailChoice({ className = "" }: { className?: string }) {
  const fetchProfile = useServerFn(getMyProfile);
  const save = useServerFn(updateNotificationPrefs);
  const [on, setOn] = useState<boolean | null>(null);

  useEffect(() => {
    fetchProfile({}).then((p) => setOn(!!p?.message_email_opt_in)).catch(() => { /* stays off and greyed out */ });
  }, [fetchProfile]);

  const change = async (value: boolean) => {
    setOn(value);
    try {
      await save({ data: { message_email_opt_in: value } });
    } catch (e) {
      setOn(!value);
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  };

  return (
    <label className={`flex items-start gap-3 text-sm ${className}`}>
      <Checkbox checked={on === true} disabled={on === null} onCheckedChange={(v) => change(v === true)} className="mt-0.5" />
      <span>
        <span className="font-medium">Email me when a player writes to me</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">Only if you haven't read it within 10 minutes.</span>
      </span>
    </label>
  );
}
