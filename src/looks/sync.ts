/** Copies the player's look choices to their account, so they follow them to
 *  another device. Best effort: the choice on this device always works. */
import { supabase } from "@/integrations/supabase/client";
import { getMyLookPrefs, saveMyLookPrefs } from "@/lib/looks.functions";
import { cleanLookPrefs, loadLookPrefs, saveLookPrefs, type LookPrefs } from "./prefs";

let pulledFor: string | null = null;

async function signedInAs(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Once per visit and account: take the saved choice, or save this device's. */
export async function pullLookPrefs() {
  try {
    const me = await signedInAs();
    if (!me || pulledFor === me) return;
    pulledFor = me;
    const before = loadLookPrefs();
    const saved = await getMyLookPrefs();
    if (loadLookPrefs() !== before) return; // changed while loading: newest wins
    if (saved) saveLookPrefs(cleanLookPrefs(saved));
    else if (before.set || before.board) await saveMyLookPrefs({ data: before });
  } catch {
    /* offline, or the column isn't there yet */
  }
}

export async function pushLookPrefs(prefs: LookPrefs) {
  try {
    if (await signedInAs()) await saveMyLookPrefs({ data: prefs });
  } catch {
    /* kept on this device */
  }
}
