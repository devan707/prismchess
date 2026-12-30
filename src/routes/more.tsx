import { endArtPass } from "@/lib/art.functions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Feedback } from "@/components/support/Feedback";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { useAddToHomeScreen } from "@/components/home/AddToHomeScreen";
import { ThemeChoice } from "@/components/shell/ThemeChoice";
import { VersionLine } from "@/components/shell/VersionLine";
import { TRAILER_URL } from "@/lib/about";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/useAccountName";
import { Avatar } from "@/components/forum/parts";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cancelMyOpenChallenges } from "@/lib/push.functions";
import { resetAllPlaybooks } from "@/game/ai/playbook";
import { ask } from "@/components/ui/ask";
import { toast } from "sonner";
import {
  User as UserIcon, Users, Mail, MessagesSquare, History, BookOpen,
  Bell, Download, LogOut, LogIn, ChevronRight, Brain, Swords, LifeBuoy, Info, Shield, Heart, Star, Trophy, Play, ExternalLink, MessageSquarePlus,
} from "@/components/icons";

export const Route = createFileRoute("/more")({
  head: () => ({
    meta: [
      { title: "More · Prism Chess" },
      { name: "description", content: "Profile, friends, messages, history, and settings." },
    ],
  }),
  component: More,
});

interface RowProps {
  to?: string;
  /** An address outside the game. It opens in a new tab. */
  href?: string;
  onClick?: () => void;
  icon: typeof UserIcon;
  label: string;
  hint?: string;
  destructive?: boolean;
}

function Row({ to, href, onClick, icon: Icon, label, hint, destructive }: RowProps) {
  const inner = (
    <div className={`flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-muted/50 transition ${destructive ? "text-destructive" : ""}`}>
      <div className={`h-9 w-9 rounded flex items-center justify-center ${destructive ? "bg-destructive/10" : "bg-secondary"}`}>
        <Icon className={`h-4 w-4 ${destructive ? "text-destructive" : "text-foreground"}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm">{label}{href && <span className="sr-only"> (opens in a new tab)</span>}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      {!destructive && (href ? <ExternalLink className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />)}
    </div>
  );
  if (to) return <Link to={to as never}>{inner}</Link>;
  if (href) return <a href={href} target="_blank" rel="noreferrer">{inner}</a>;
  return <button onClick={onClick} className="w-full cursor-pointer text-left">{inner}</button>;
}

function More() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cancelOpenFn = useServerFn(cancelMyOpenChallenges);
  const account = useAccount();
  const name = account?.name ?? null;
  const homeScreen = useAddToHomeScreen();
  const [telling, setTelling] = useState(false);


  const signOut = async () => {
    try { await cancelOpenFn({}); } catch { /* noop */ }
    await qc.cancelQueries();
    qc.clear();
    await endArtPass().catch(() => {});
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  };

  return (
    <AppShell title="More" width="cards">
      <div className="space-y-6 lg:columns-2 lg:gap-8 lg:*:break-inside-avoid">
        {name ? (
          <Link to="/profile" className="block">
            <Card className="p-4 flex items-center gap-3 transition hover:border-foreground/40">
              <Avatar author={account} loaded={account?.loaded ?? false} className="h-12 w-12 text-lg" />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{name}</div>
                <div className="text-xs text-muted-foreground">View profile</div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Card>
          </Link>
        ) : (
          <Link to="/auth" className="block">
            <Card className="p-4 flex items-center gap-3 transition hover:border-foreground/40">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <LogIn className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <div className="font-semibold">Sign in</div>
                <div className="text-xs text-muted-foreground">Save your games, play friends, join the community</div>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </Card>
          </Link>
        )}

        <section className="space-y-2">
          <h2 className="title-section">Social</h2>
          <Card className="divide-y">
            <Row to="/friends" icon={Users} label="Friends" />
            <Row to="/messages" icon={Mail} label="Messages" />
            <Row to="/forum" icon={MessagesSquare} label="Forum" />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="title-section">Activity</h2>
          <Card className="divide-y">
            {name && <Row to="/badges" icon={Trophy} label="Badges" hint="What you earned, and what's left to get" />}
            {name && <Row to="/points" icon={Star} label="Points and shards" hint="How to get them, and what they're for" />}
            <Row to="/history" icon={History} label="Past games" />
            <Row to="/liked" icon={Heart} label="Liked" hint="Games and pieces you gave a heart" />
            <Row to="/multiplayer" icon={Swords} label="Online games" />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="title-section">Settings</h2>
          <Card className="divide-y">
            <div className="space-y-2 p-3">
              <div className="text-sm font-medium">Background</div>
              <ThemeChoice />
            </div>
            {homeScreen.way && <Row onClick={homeScreen.add} icon={Download} label="Add to your home screen" hint="Open Prism Chess like an app" />}
            <Row to="/profile" icon={Bell} label="Profile and notifications" hint="Picture, name, emails and alerts" />
            <Row onClick={() => setTelling(true)} icon={MessageSquarePlus} label="Give feedback" hint="What you like, and what's missing" />
            <Row to="/help" icon={LifeBuoy} label="Help & support" hint="Learn the games, or write to us" />
            <Row href={TRAILER_URL} icon={Play} label="Watch the trailer" hint="On YouTube" />
            <Row to="/about" icon={Info} label="About" hint="Who makes it, and how to support it" />
            <Row
              onClick={async () => {
                if (!(await ask({ title: "Make the computer forget?", line: "It drops everything it learned from your games, in every variant. This can't be undone.", yes: "Forget it all", danger: true }))) return;
                resetAllPlaybooks();
                toast.success("The computer starts fresh");
              }}
              icon={Brain}
              label="Reset the computer's memory"
              hint="It forgets what it learned from your games"
            />
          </Card>
        </section>

        <section className="space-y-2">
          <h2 className="title-section">Legal</h2>
          <Card className="divide-y">
            <Row to="/terms" icon={BookOpen} label="Terms of Service" />
            <Row to="/privacy" icon={Shield} label="Privacy Policy" />
          </Card>
        </section>

        {name && (
          <section>
            <Card>
              <Row onClick={signOut} icon={LogOut} label="Sign out" destructive />
            </Card>
          </section>
        )}

        <VersionLine />
      </div>
      {homeScreen.box}
      <Feedback open={telling} onClose={() => setTelling(false)} />
    </AppShell>
  );
}
