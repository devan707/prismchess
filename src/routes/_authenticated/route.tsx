import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isGuestUser } from "@/lib/guest";
import { signLiveUpdates } from "@/lib/live-updates";
import { AnnouncementGate } from "@/components/announcements/AnnouncementGate";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { redirect: location.href } as never });
    // Before any page below asks for live updates.
    await signLiveUpdates(supabase);
    // Guests came through an invite link. They get their game and nothing else.
    if (isGuestUser(data.user)) {
      if (/^\/multiplayer\/[0-9a-f-]{36}\/?$/.test(location.pathname)) return { user: data.user };
      throw redirect({ to: "/auth", search: { redirect: location.href } as never });
    }

    // Gate the rest of the app behind onboarding completion.
    if (location.pathname !== "/onboarding") {
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (profile && profile.onboarded === false) {
        throw redirect({ to: "/onboarding", search: { redirect: location.href } as never });
      }
    }
    return { user: data.user };
  },
  component: SignedInLayout,
});

function SignedInLayout() {
  const { user } = Route.useRouteContext();
  return (
    <>
      <Outlet />
      {!isGuestUser(user) && <AnnouncementGate joined={user.created_at} />}
    </>
  );
}
