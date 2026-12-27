import { useState } from "react";
import { PickSymbol } from "@/components/prompts/PickSymbol";
import { Reminder } from "@/components/prompts/Reminder";
import { useReminder } from "@/components/prompts/useReminder";

/** Shown while someone writes their first post ever. */
export function FirstPost({ writing }: { writing: boolean }) {
  const { progress, close } = useReminder("first-post", writing);
  const [picked, setPicked] = useState(false);
  if (!progress) return null;
  const ask = !progress.picture && !picked;
  return (
    <Reminder
      title="Your first post"
      line={ask ? "Be kind, and have fun with it. Pick a symbol or a piece, so people know you." : "Be kind, and have fun with it."}
      onClose={close}
      className="prism-panel"
    >
      {ask && <PickSymbol onPicked={() => setPicked(true)} />}
    </Reminder>
  );
}
