import {L} from './levels.mjs';export const V={easy:L.easy,'easy, no lines':{...L.easy,free:1},medium:L.medium,'medium, no lines':{...L.medium,free:1},hard:L.hard,'medium, no huge hound':{...L.medium,big:0}};
const n={n:2,shield2:1,fallCost:1000,width:8},c={shield2:1,eye:.97};
export const P={'careful early':[{...c,shield1:1},400],'careful idle first':[{...c,idle:1},400],'plans early':[{...n,shield1:1},40],'plans idle first':[{...n,idle:1},40]};
