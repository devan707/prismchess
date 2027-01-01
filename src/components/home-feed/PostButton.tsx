import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Gamepad2, Lightbulb, MessageSquare, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useBackCloses } from "@/hooks/useBackCloses";

const KINDS = [
  { name: "Write something", line: "A question or a thought", Icon: MessageSquare, search: {} },
  { name: "Show a game or piece", line: "Made on Prism Chess", Icon: Gamepad2, search: { section: "showcase", stage: "here" } },
  { name: "Show a game from elsewhere", line: "A link, with a picture or video", Icon: ExternalLink, search: { section: "showcase", stage: "elsewhere" } },
  { name: "Share an idea", line: "Rules or a prototype", Icon: Lightbulb, search: { section: "showcase", stage: "idea" } },
] as const;

/** The one way to post from Home: a round + on a phone, a button in the side column on a computer.
 *  Without an account the form itself sends them to sign up, and back to the form they picked. */
export function PostButton({ round }: { round?: boolean }) {
  const [open, setOpen] = useState(false);
  useBackCloses(open, () => setOpen(false));
  return (
    <>
      {round ? (
        <button type="button" aria-label="New post" onClick={() => setOpen(true)} className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none lg:hidden">
          <Plus className="h-7 w-7" aria-hidden />
        </button>
      ) : <Button className="h-11 w-full" onClick={() => setOpen(true)}><Plus /> Post</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle className="font-display">What do you want to post?</DialogTitle>
          <DialogDescription className="sr-only">Pick one, and you get the form for it.</DialogDescription>
          <nav aria-label="New post" className="-mx-2 space-y-1">
            {KINDS.map(({ name, line, Icon, search }) => (
              <Link key={name} to="/forum/new" search={search} className="flex min-h-14 items-center gap-3 rounded-md px-2 py-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0"><span className="block font-medium">{name}</span><span className="block text-sm text-muted-foreground">{line}</span></span>
              </Link>
            ))}
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
