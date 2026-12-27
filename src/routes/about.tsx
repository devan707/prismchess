import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Heart } from "@/components/icons";
import { AppShell } from "@/components/shell/AppShell";
import { VersionLine } from "@/components/shell/VersionLine";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CODE_URL, MAKER_URL, SUPPORT_URL } from "@/lib/about";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About · Prism Chess" },
      { name: "description", content: "Who makes Prism Chess, and how to support it." },
    ],
  }),
  component: About,
});

/** The only place the game mentions money. Call it support, never a donation:
 *  payment services keep that word for charities. */
function About() {
  return (
    <AppShell title="About" back="/more" width="narrow">
      <Card className="space-y-4 p-5 leading-relaxed">
        <p>
          Prism Chess is made by{" "}
          <a href={MAKER_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">one solo developer</a>.
          It's free while it's in development, and the plan is to keep it up for a very long time.
        </p>
        <p>If you love it and want to see it stay alive, help pay for the hosting.</p>
        <Out to={SUPPORT_URL}><Heart /> Support Prism Chess</Out>
        <p className="border-t pt-4">Are you a developer? The code is open on GitHub, and collaborators are welcome.</p>
        <Out to={CODE_URL} variant="secondary">Help on GitHub</Out>
      </Card>
      <div className="mt-3"><VersionLine /></div>
    </AppShell>
  );
}

/** A button that leaves the game, in a new tab. */
function Out({ to, variant, children }: { to: string; variant?: "secondary"; children: ReactNode }) {
  return (
    <Button asChild variant={variant} className="w-full">
      <a href={to} target="_blank" rel="noreferrer">
        {children} <ExternalLink /> <span className="sr-only">(opens in a new tab)</span>
      </a>
    </Button>
  );
}
