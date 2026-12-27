import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { houseRules } from "@/lib/house-rules";

export const Route = createFileRoute("/house-rules")({
  head: () => ({
    meta: [
      { title: "House rules · Prism Chess" },
      { name: "description", content: "Six short rules for playing, posting and sharing on Prism Chess." },
    ],
  }),
  component: HouseRules,
});

function HouseRules() {
  return (
    <AppShell title="House rules" back="/more" width="narrow">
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
