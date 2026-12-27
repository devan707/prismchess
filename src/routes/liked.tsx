import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { LikedList } from "@/components/social/LikedList";

export const Route = createFileRoute("/liked")({
  head: () => ({ meta: [{ title: "Liked · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <AppShell title="Liked" back="/more" intro="The games and pieces you gave a heart. Only you can see this.">
      <LikedList />
    </AppShell>
  ),
});
