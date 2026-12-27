import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  getNextUnseenAnnouncement,
  markAnnouncementRead,
  markWelcomed,
} from "@/lib/announcements.functions";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { hasSeenIntro, IntroDialog } from "@/components/intro/Intro";
import { AnnouncementModal, type AnnouncementForModal } from "./AnnouncementModal";

const SESSION_SNOOZE_KEY = "pc:annSnooze";

export function AnnouncementGate() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const fetchNext = useServerFn(getNextUnseenAnnouncement);
  const markRead = useServerFn(markAnnouncementRead);
  const setWelcomed = useServerFn(markWelcomed);

  const [welcomeOpen, setWelcomeOpen] = useState(false);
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
        if (!r.welcomed && !hasSeenIntro()) {
          setWelcomeOpen(true);
          return;
        }
        // Saw the intro before signing up: once is enough.
        if (!r.welcomed) setWelcomed({}).catch(() => {});
        if (r.announcement) {
          setAnn(r.announcement as AnnouncementForModal);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiet]);

  const introTurn = usePromptTurn("intro", welcomeOpen && !quiet);
  const annTurn = usePromptTurn("announcement", !!ann && !quiet);

  const dismissWelcome = () => {
    promptClosed("intro");
    setWelcomeOpen(false);
    sessionStorage.setItem(SESSION_SNOOZE_KEY, "1");
    setWelcomed({}).catch(() => {});
  };

  const dismissAnn = () => {
    const current = ann;
    promptClosed("announcement");
    setAnn(null);
    sessionStorage.setItem(SESSION_SNOOZE_KEY, "1");
    if (current) markRead({ data: { id: current.id } }).catch(() => {});
  };

  return (
    <>
      {introTurn && <IntroDialog open onClose={dismissWelcome} />}
      {ann && annTurn && <AnnouncementModal announcement={ann} open onDismiss={dismissAnn} />}
    </>
  );
}
