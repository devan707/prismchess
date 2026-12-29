// A win of the first Road can still be waiting on a device, from a player who hadn't signed in yet. It's played over on the road
// and the rules it was won on, so it still gives its shield. engine.js here is the engine of that day, unchanged. Server only.
import { Dungeon } from "./engine.js";
import { ROAD } from "./the-road.js";

export const wonBefore = (quest, moves, level) => quest === ROAD.id && Dungeon.check(ROAD, moves, level);
