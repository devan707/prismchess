import { useState } from 'react';
import { FullScreen } from '@/components/make/FullScreen';
import { Button } from '@/components/ui/button';
import type { MoveStep, StepDirAbs } from '@/game/customMovement';
import { BoardViewport } from '@/components/designer/BoardViewport';
const N=9,C=4;
const D:Record<string,StepDirAbs>={'-1,-1':'NW','-1,0':'N','-1,1':'NE','0,-1':'W','0,1':'E','1,-1':'SW','1,0':'S','1,1':'SE'};
export function DrawPath({ onClose,onUse }: { steps:MoveStep[]; onClose:()=>void;onUse:(s:MoveStep[])=>void }) {
  const [path,setPath]=useState<{r:number;c:number}[]>([{r:C,c:C}]),[all,setAll]=useState(false);
  const take=(r:number,c:number)=>{const last=path.at(-1)!;const dr=r-last.r,dc=c-last.c;if(path.length>=7||(!dr&&!dc)|| (dr&&dc&&Math.abs(dr)!==Math.abs(dc)))return;setPath([...path,{r,c}]);};
  const use=()=>onUse(path.slice(1).map((q,i)=>{const prev=path[i],dr=q.r-prev.r,dc=q.c-prev.c;return {direction:{kind:'absolute',dir:all&&i===0?'any-8':D[`${Math.sign(dr)},${Math.sign(dc)}`]},distance:Math.max(Math.abs(dr),Math.abs(dc)),jumps:false,captures:true};}));
  return <FullScreen title="Draw a move" onClose={onClose} line="Start at the center. Tap each landing square in order; use straight or diagonal segments." narrow footer={<Button disabled={path.length<2} onClick={use} className="w-full h-12">Use this path</Button>}>
    <BoardViewport><div className="grid grid-cols-9 aspect-square" role="group" aria-label="Draw movement path">{Array.from({length:N*N},(_,i)=>{const r=Math.floor(i/N),c=i%N,n=path.findIndex(q=>q.r===r&&q.c===c);return <button key={i} type="button" aria-label={`Row ${r+1}, column ${c+1}`} aria-pressed={n>=0} onClick={()=>take(r,c)} className="min-w-0 border border-border/30 text-sm font-bold" style={{background:(r+c)%2?'var(--board-light)':'var(--board-dark)'}}>{n===0?'●':n>0?n:''}</button>;})}</div></BoardViewport>
    <div className="flex gap-2 mt-3"><Button variant="outline" onClick={()=>setPath(path.slice(0,-1))} disabled={path.length<2}>Undo step</Button><Button variant="ghost" onClick={()=>setPath([{r:C,c:C}])}>Clear</Button></div>
    <label className="flex items-center gap-2 min-h-11 text-sm"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>Start this path in every direction</label>
    <p className="text-sm text-muted-foreground">Fine-tune jumps, taking and distance after using it.</p>
  </FullScreen>;
}
