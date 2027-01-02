import type { MoveOption, MoveStep } from './customMovement';
import type { Offset } from './types';
import { compileMovement, pathBranches, MAX_PATH_BRANCHES } from './customMovement';
/** Ordered exact step endpoints plus transit squares. Legacy definitions bypass this. */
export interface Path { to: Offset; via: Offset[]; land: { at: Offset; take: boolean }[]; key: string; kind: MoveOption['kind'] }
export const advancedPath = (o:MoveOption) => o.steps.some((s,i)=>s.stop||s.take||i<o.steps.length-1&&s.each);
export function pathsOf(o:MoveOption):Path[] {
  const out:Path[]=[];
  if(pathBranches(o.steps)>MAX_PATH_BRANCHES)return out;
  const walk=(i:number,at:Offset,prev:Offset|null,via:Offset[],land:Path['land'])=>{
    const s=o.steps[i]; if(!s)return;
    // Reuse the compiler's absolute and relative direction expansion.
    const dirs=compileMovement(prev&&s.direction.kind==='relative'?[{direction:{kind:'absolute',dir:dirOf(prev)},distance:1,jumps:true,captures:true},{...s,distance:1,jumps:true,each:undefined}]:[{...s,distance:1,jumps:true,each:undefined}]).moveSpec.leaps??[];
    const offsets=dirs.map(d=>prev&&s.direction.kind==='relative'?{dr:d.dr-prev.dr,dc:d.dc-prev.dc}:d);
    const max=s.distance==='unlimited'?15:s.distance;
    for(const d of offsets)for(let n=(s.each||s.distance==='unlimited')?1:max;n<=max;n++){
      const to={dr:at.dr+d.dr*n,dc:at.dc+d.dc*n};
      const travel=s.jumps?[]:Array.from({length:n-1},(_,k)=>({dr:at.dr+d.dr*(k+1),dc:at.dc+d.dc*(k+1)}));
      const transit=[...via,...travel];
      const lands=[...land,{at:to,take:!!s.take}];
      const last=i===o.steps.length-1;
      if(last||s.stop||s.take){const end=[...lands.slice(0,-1)];const kind=last?o.kind:s.stop?s.take?'move-or-capture':'move-only':'capture-only';
        if(to.dr||to.dc)out.push({to,via:transit,land:end,key:JSON.stringify([to,transit,end,i]),kind});}
      if(!last) walk(i+1,to,d,[...transit,...(!s.take?[to]:[])],s.take?lands:land);
    }
  };
  walk(0,{dr:0,dc:0},null,[],[]);return out;
}
function dirOf(d:Offset): import('./customMovement').StepDirAbs {return ({'-1,0':'N','-1,1':'NE','0,1':'E','1,1':'SE','1,0':'S','1,-1':'SW','0,-1':'W','-1,-1':'NW'} as Record<string,import('./customMovement').StepDirAbs>)[`${d.dr},${d.dc}`];}
