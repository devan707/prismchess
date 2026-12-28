// Test copy only: Google can't be reached from here, so this makes a made-up new player instead.
type SignInOptions = { redirect_uri?: string; extraParams?: Record<string, string> };
export const lovable = {
  auth: {
    signInWithOAuth: async (_provider: "google" | "apple" | "microsoft" | "lovable", opts?: SignInOptions): Promise<{ redirected: boolean; error?: Error }> => {
      const to = new URL(opts?.redirect_uri ?? "/", window.location.origin);
      window.location.assign(`/test-google?to=${encodeURIComponent(to.pathname + to.search)}`);
      return { redirected: true };
    },
  },
};
