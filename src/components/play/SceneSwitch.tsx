import { saveScenes, useBoardChoice, useScenes } from "@/board3d/prefs";
import { Segments } from "@/components/ui/segments";
import { useAnimations } from "@/fx/prefs";

/** How much of a show captures and endings are on the 3D board. */
export function SceneSwitch({ game }: { game: string }) {
  const scenes = useScenes();
  const animations = useAnimations();
  if (useBoardChoice(game) !== "3d" || !animations) return null;
  return (
    <Segments
      label="Captures"
      value={scenes}
      options={[
        ["quick", "Quick"],
        ["cinematic", "Cinematic"],
      ]}
      onChange={saveScenes}
    />
  );
}
