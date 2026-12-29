import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { SecondLook } from "@/components/art/SecondLook";
import { houseRules } from "@/lib/house-rules";

export const Route = createFileRoute("/house-rules")({
  // Where "Your picture isn't up" leads.
  validateSearch: (s: Record<string, unknown>): { picture?: string } =>
    typeof s.picture === "string" && /^[0-9a-f-]{36}$/.test(s.picture) ? { picture: s.picture } : {},
  head: () => ({
    meta: [
      { title: "House rules · Prism Chess" },
      { name: "description", content: "Six short rules for playing, posting and sharing on Prism Chess." },
    ],
  }),
  component: HouseRules,
});

function HouseRules() {
  const { picture } = Route.useSearch();
  return (
    <AppShell title="House rules" back="/more" width="narrow">
      {picture && <SecondLook id={picture} />}
      <Card className="space-y-4 p-5 leading-relaxed">
        <ul className="space-y-4">
          {houseRules().map((rule) => (
            <li key={rule.title}>
              <strong className="font-semibold">{rule.title}</strong> {rule.text}
            </li>
          ))}
        </ul>
        <p className="border-t pt-4">If you break the rules, I may remove what you posted or suspend your account.</p>
        <p className="text-sm text-muted-foreground">
          The full version is in the <Link to="/terms" hash="acceptable-use" className="underline">Terms</Link>.
        </p>
      </Card>
    </AppShell>
  );
}
