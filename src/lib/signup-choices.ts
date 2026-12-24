import type { User } from "@supabase/supabase-js";

/** The boxes someone ticked on the sign-up form, carried to the setup page so
 *  they aren't asked twice. */
export interface SignupChoices {
  age_confirmed: true;
  terms_accepted: true;
  email_updates: boolean;
}

const KEY = "pc:signupChoices";

function parse(value: unknown): SignupChoices | null {
  const v = value as Partial<SignupChoices> | null | undefined;
  if (!v || v.age_confirmed !== true || v.terms_accepted !== true) return null;
  return { age_confirmed: true, terms_accepted: true, email_updates: v.email_updates === true };
}

/** For "Continue with Google", which leaves the page and comes back in the same tab. */
export function rememberSignupChoices(choices: SignupChoices): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(choices));
  } catch {
    /* storage blocked: the setup page asks again */
  }
}

export function forgetSignupChoices(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}

/** Email sign-ups carry the choices on the account, Google sign-ups in this tab. */
export function readSignupChoices(user: User | null): SignupChoices | null {
  const fromAccount = parse(user?.user_metadata?.signup_choices);
  if (fromAccount) return fromAccount;
  try {
    return parse(JSON.parse(sessionStorage.getItem(KEY) ?? "null"));
  } catch {
    return null;
  }
}
