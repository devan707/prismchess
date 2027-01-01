/** Checks the rules talk about. Turn one on in the same release as the check
 *  itself, so the rules and the terms never promise something that isn't there. */
export const CHECKS = {
  /** Uploaded pictures are looked at automatically. */
  pictures: true,
  /** A post that several players report is hidden until someone looks. */
  reports: true,
  /** Private messages, comments and friend requests have a limit too. */
  messages: true,
};

/** Short on purpose. No exact numbers: they only help someone get around them. */
export function houseRules(checks: Pick<typeof CHECKS, "pictures" | "reports"> = CHECKS): { title: string; text: string }[] {
  const report = [
    "Report it.",
    checks.reports && "Posts that get several reports are hidden until I look.",
    checks.pictures && "Pictures are checked automatically.",
  ];
  return [
    { title: "Be kind.", text: "Argue about chess, not about people." },
    { title: "Keep it clean.", text: "Some players are kids. No sexual content, no hate, no slurs, nothing cruel." },
    { title: "Share your own work.", text: "Post art and ideas you made or have the right to use. Characters from movies, books and other games usually belong to someone else. If you remix someone's game, or show one you didn't make, credit them." },
    { title: "Play fair.", text: "Don't use a chess engine against other people." },
    { title: "No spam.", text: "Made a chess game somewhere else? Show it in the forum's Showcase, once a week at most. There are daily limits too, which you won't notice unless you're a bot." },
    { title: "See something bad?", text: report.filter(Boolean).join(" ") },
  ];
}
