// The uncle's thinking, away from the screen.
importScripts("engine.js"); const C = castle();
onmessage = ({ data: { id, level, stage, list, how, seen } }) => { C.level(level, stage); const g = C.start(); for (const m of list) C.play(g, m); postMessage({ id, move: C.think(g, how, seen) }); };
