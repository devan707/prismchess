import {L} from './levels.mjs';export const V={};for(const k of ['easy','medium','hard'])V[k]=L[k];V.easyNoGuard={...L.easy,guards:[]};V.easyG1={...L.easy,sight:1};
const n={n:2,shield2:1,fallCost:1000,width:8},c={shield2:1,eye:.97};
export const P={'careful early':[{...c,shield1:1},400],'careful late':[{...c,late:1},400],'fair careful':[{...c,shield1:1,fair:1},150],'plans early':[{...n,shield1:1},40],'plans late':[{...n,late:1},40],'plans falls fast':[{...n,late:1,fallCost:-500},40],'plans 3 deep':[{...n,n:3,width:6,shield1:1},12]};
