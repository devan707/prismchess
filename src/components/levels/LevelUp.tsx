import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { useBackCloses } from "@/hooks/useBackCloses";
import { LEVEL_POINTS, newLook, TOP_LEVEL } from "@/lib/levels";
import { count, levelShards } from "@/lib/shards";
import woodChest from "@/quests/frame/img/chest-easy.webp";
import { FramedPicture } from "./FramedPicture";

export interface Reached {
  from: number;
  level: number;
  points: number;
  me: { name: string; avatar: string | null; avatar_url: string | null } | null;
}

const RAYS = ["#e9a7a3", "#e8cf97", "#a9d9b5", "#9fcbe6", "#c9b1e8"];

/** Fills the screen once for a new level. Always dark, on both themes, like the loading screen. */
export function LevelUp({ reached: r, onClose }: { reached: Reached; onClose: () => void }) {
  useBackCloses(true, onClose);
  const frame = newLook(r.from, r.level);
  let got = 0;
  for (let l = r.from + 1; l <= r.level; l++) got += levelShards(l);
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-0 z-[105] flex flex-col items-center overflow-y-auto bg-[#0b1113] bg-(image:--level-haze) px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] text-center text-white outline-none animate-in fade-in duration-500 motion-reduce:animate-none"
        >
          <div className="my-auto w-full max-w-sm">
            <p className="text-base text-white/75">You reached</p>
            <div className="relative mx-auto my-6 h-64 w-64">
              <svg aria-hidden viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full animate-in fade-in zoom-in-75 duration-1000 motion-reduce:animate-none">
                {Array.from({ length: 28 }, (_, i) => {
                  const long = i % 2 === 0;
                  return <line key={i} x1="0" x2="0" y1={long ? -82 : -80} y2={long ? -98 : -88} transform={`rotate(${(i * 360) / 28})`} stroke={RAYS[i % RAYS.length]} strokeWidth={long ? 1.5 : 1} strokeLinecap="round" opacity={long ? 0.75 : 0.45} />;
                })}
              </svg>
              <FramedPicture level={r.level} avatar={r.me?.avatar} avatarUrl={r.me?.avatar_url} name={r.me?.name} className="absolute inset-[14%] text-6xl animate-in zoom-in-90 duration-700 motion-reduce:animate-none" />
            </div>
            <Dialog.Title className="cover-name mx-auto w-fit text-5xl">Level {r.level}</Dialog.Title>
            <Dialog.Description className="mt-3 text-base text-white/90">
              {r.points.toLocaleString()} points. Everyone sees your new level.
            </Dialog.Description>
            <p className="mt-4 flex items-center justify-center gap-2 text-base font-semibold tabular-nums"><img src={woodChest} alt="" width={36} height={36} className="h-9 w-9" /> +{count(got)} bonus shards</p>
            {frame && (
              <div className="mt-6 flex items-center gap-4 rounded-xl border border-white/15 bg-white/5 p-3 text-left">
                <img src={frame.frame} alt="" className="h-12 w-12" />
                <div>
                  <p className="text-sm font-semibold">New: {frame.frameName}</p>
                  <p className="text-sm text-white/70">It goes around your picture.</p>
                </div>
              </div>
            )}
            <Button className="mt-6 h-12 w-full text-base" onClick={onClose}>Continue</Button>
            <p className="mt-4 text-sm text-white/70">
              {r.level < TOP_LEVEL ? `Level ${r.level + 1} is at ${LEVEL_POINTS[r.level].toLocaleString()} points` : "That's the highest level there is."}
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
