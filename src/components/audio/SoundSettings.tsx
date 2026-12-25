import type { ReactNode } from "react";
import { Volume2, VolumeX } from "@/components/icons";
import { HAS_MUSIC } from "@/audio/music";
import { saveSound, toggleSound, useSoundPrefs, type SoundPrefs } from "@/audio/prefs";
import { Button } from "@/components/ui/button";
import { GameTool } from "@/components/shell/GameTools";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { sfx } from "@/lib/sfx";

/** Sound effects and music, each with its own switch and volume. */
export function SoundSettings() {
  return (
    <div className="space-y-5">
      <Channel which="effects" name="Sound effects" onTry={() => sfx.play("capture")} />
      {HAS_MUSIC && <Channel which="music" name="Music" />}
    </div>
  );
}

function SoundPopover({ trigger, side }: { trigger: ReactNode; side?: "top" }) {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent side={side} align={side ? "center" : "end"} className="w-64">
        <SoundSettings />
      </PopoverContent>
    </Popover>
  );
}

function useSilent() {
  const { effects, music } = useSoundPrefs();
  return !effects.on && !(HAS_MUSIC && music.on);
}

/** Everything off with one tap, and back the way it was with another. In the bar above a game. */
export function SoundToggle() {
  const silent = useSilent();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={silent ? "Turn the sound on" : "Turn the sound off"}
      className={silent ? "text-muted-foreground" : undefined}
      onClick={toggleSound}
    >
      {silent ? <VolumeX /> : <Volume2 />}
    </Button>
  );
}

/** The same settings behind a speaker icon. */
export function SoundButton() {
  const silent = useSilent();
  return (
    <SoundPopover
      trigger={
        <Button type="button" variant="ghost" size="icon" title="Sound" aria-label={silent ? "Sound, off" : "Sound"}>
          {silent ? <VolumeX /> : <Volume2 />}
        </Button>
      }
    />
  );
}

/** The same settings in the bar under a game. */
export function SoundTool() {
  const silent = useSilent();
  return <SoundPopover side="top" trigger={<GameTool icon={silent ? VolumeX : Volume2} label="Sound" aria-label={silent ? "Sound, off" : "Sound"} />} />;
}

function Channel(props: { which: keyof SoundPrefs; name: string; onTry?: () => void }) {
  const { which, name, onTry } = props;
  const { on, volume } = useSoundPrefs()[which];
  const id = `sound-${which}`;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-sm">
          {name}
        </Label>
        <Switch id={id} checked={on} onCheckedChange={(v) => saveSound(which, { on: v })} />
      </div>
      <Slider
        className="py-2"
        aria-label={`${name} volume`}
        min={0}
        max={100}
        step={5}
        disabled={!on}
        value={[Math.round(volume * 100)]}
        onValueChange={([v]) => saveSound(which, { volume: v / 100 })}
        onValueCommit={() => onTry?.()}
      />
    </div>
  );
}
