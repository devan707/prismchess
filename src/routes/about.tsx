import { useState, type ReactNode } from "react";
import { canonical } from "@/lib/share";
import { createFileRoute } from "@tanstack/react-router";
import { GiveLink, useGiving } from "@/components/give/GiveLink";
import { ExternalLink, Heart, MessageSquarePlus } from "@/components/icons";
import { AppShell } from "@/components/shell/AppShell";
import { VersionLine } from "@/components/shell/VersionLine";
import { Feedback } from "@/components/support/Feedback";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CODE_URL, MAKER_URL, SUPPORT_URL } from "@/lib/about";

export const Route = createFileRoute("/about")({
  head: () => ({
    links: canonical("/about"),
    meta: [
      { title: "About · Prism Chess" },
      { name: "description", content: "Who makes Prism Chess, and how to support it." },
      { property: "og:title", content: "About · Prism Chess" },
      { property: "og:description", content: "Who makes Prism Chess, and how to support its development." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

/** Call it support, never a donation: payment services keep that word for charities. */
function About() {
  const [telling, setTelling] = useState(false);
  const { giving } = useGiving();
  return (
    <AppShell title="About" back="/more" width="narrow">
      <Card className="space-y-4 p-5 leading-relaxed">
        <p>
          I want Prism Chess to be the best place to play and make chess variants. I'm building it{" "}
          <a href={MAKER_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">on my own</a>, and
          your ideas decide what comes next.
        </p>
        <Button variant="secondary" className="w-full" onClick={() => setTelling(true)}><MessageSquarePlus /> Give feedback</Button>
        <p className="border-t pt-4">
          Prism Chess is free to play and build in. Shards only pay for the AI.
        </p>
        <div className="space-y-3">
          <h2 className="title-section">Support development</h2>
          <p>If you’re getting something out of Prism Chess and want to help me develop new games, tools and features, you can support my work on Ko-fi. It’s completely optional.</p>
          <Out to={SUPPORT_URL} variant="secondary"><Heart /> Support on Ko-fi</Out>
        </div>
        {giving?.on && (
          <>
            <p>If you love it and want to see it stay alive, give to the community chest. Gifts pay for the AI and support me.</p>
            <GiveLink className="w-full" />
          </>
        )}
        <p className="border-t pt-4">Are you a developer? The code is open on GitHub, and collaborators are welcome.</p>
        <Out to={CODE_URL} variant="secondary">Help on GitHub</Out>
      </Card>
      <div className="mt-3"><VersionLine /></div>
      <Feedback open={telling} onClose={() => setTelling(false)} />
    </AppShell>
  );
}

/** A button that leaves the game, in a new tab. */
function Out({ to, variant, children }: { to: string; variant?: "secondary"; children: ReactNode }) {
  return (
    <Button asChild variant={variant} className="w-full">
      <a href={to} target="_blank" rel="noopener noreferrer">
        {children} <ExternalLink /> <span className="sr-only">(opens in a new tab)</span>
      </a>
    </Button>
  );
}
