import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  getNextUnseenAnnouncement,
  markAnnouncementRead,
  markWelcomed,
} from "@/lib/announcements.functions";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { hasSeenIntro } from "@/components/intro/Intro";
import { AnnouncementModal, type AnnouncementForModal } from "./AnnouncementModal";

const SESSION_SNOOZE_KEY = "pc:annSnooze";

/** `joined`: when the account was made. */
export function AnnouncementGate({ joined }: { joined: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const fetchNext = useServerFn(getNextUnseenAnnouncement);
  const markRead = useServerFn(markAnnouncementRead);
  const setWelcomed = useServerFn(markWelcomed);

  const [ann, setAnn] = useState<AnnouncementForModal | null>(null);

  // Never over a running game or a lesson, a badge just kept, or while someone sets up their account or writes a post.
  const quiet = pathname === "/onboarding" || pathname === "/badge" || pathname === "/learn" || pathname === "/forum/new" || /^\/multiplayer\/./.test(pathname);
  const asked = useRef(false);

  useEffect(() => {
    if (quiet || asked.current) return;
    asked.current = true;
    if (sessionStorage.getItem(SESSION_SNOOZE_KEY) === "1") return;
    let cancelled = false;
    fetchNext({})
      .then((r) => {
        if (cancelled) return;
        // Read the letter before signing up: once is enough.
        if (!r.welcomed && hasSeenIntro()) setWelcomed({}).catch(() => {});
        // Someone new hasn't missed anything yet: what came out before they joined can wait
        // until they know the place.
        if (r.announcement && (r.welcomed || r.announcement.published_at > joined)) {
          setAnn(r.announcement as AnnouncementForModal);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiet]);

  const annTurn = usePromptTurn("announcement", !!ann && !quiet);

  const dismissAnn = () => {
    const current = ann;
    promptClosed("announcement");
    setAnn(null);
    sessionStorage.setItem(SESSION_SNOOZE_KEY, "1");
    if (current) markRead({ data: { id: current.id } }).catch(() => {});
  };

  return (
    <>{ann && annTurn && <AnnouncementModal announcement={ann} open onDismiss={dismissAnn} />}</>
  );
}
