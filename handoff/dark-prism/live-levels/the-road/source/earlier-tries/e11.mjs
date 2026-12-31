import {L} from './levels.mjs';export const V=L;
const n={n:2,shield2:1,fallCost:1000,width:8},c={shield2:1,eye:.97};
export const P={'careless early':[{...c,shield1:1,eye:.85},400],'careful early':[{...c,shield1:1},400],'careful late':[{...c,late:1},400],'fair careful':[{...c,shield1:1,fair:1},150],'plans early':[{...n,shield1:1},40],'plans late':[{...n,late:1},40],'plans falls fast':[{...n,late:1,fallCost:-500},40],'plans together':[{...n,shield1:1,pair:2},40],'plans apart':[{...n,shield1:1,pair:-2},40]};
