import { Volume2, VolumeX } from "@/components/icons";
import { HAS_MUSIC } from "@/audio/music";
import { saveSound, useSoundPrefs, type SoundPrefs } from "@/audio/prefs";
import { Button } from "@/components/ui/button";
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

/** The same settings behind a speaker icon, for a game's top bar. */
export function SoundButton() {
  const { effects, music } = useSoundPrefs();
  const silent = !effects.on && !(HAS_MUSIC && music.on);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title="Sound"
          aria-label={silent ? "Sound, off" : "Sound"}
        >
          {silent ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <SoundSettings />
      </PopoverContent>
    </Popover>
  );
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
