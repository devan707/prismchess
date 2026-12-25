import { useEffect, useState } from "react";

let asked: Promise<boolean> | null = null;

/** Whether playing without an account is switched on for the game right now.
 *  The switch is a sign-in setting, so this asks the sign-in service. */
function guestsOn(): Promise<boolean> {
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
  asked ??= fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: key } })
    .then(async (r) => r.ok && (await r.json())?.external?.anonymous_users === true)
    .catch(() => { asked = null; return false; });
  return asked;
}

/** False until we know, so nothing promises play without an account too early. */
export function useGuestsOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => { let live = true; void guestsOn().then((v) => { if (live) setOn(v); }); return () => { live = false; }; }, []);
  return on;
}
