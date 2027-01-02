import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/input';
import { defaultStep, type MoveStep } from '@/game/customMovement';
import { optionsFrom, plainLine, setPart, dirFrom, dirsOf, type Line } from '@/game/sentences';
import { StepsEditor } from './StepsEditor';
import { Way, CARD, QUIET } from './Sentence';
import type { PieceDef } from '@/game/types';
import type { OwnPieces } from './PieceChoice';
import { DrawPath } from './DrawPath';
export function MoveCard({ line, number, me, own, onChange, onRemove, onThen, canAdd = true, children, onFocus }: { line: Line; number: number; me: PieceDef; own: OwnPieces; onChange: (l:Line)=>void; onRemove?:()=>void; onThen:()=>void; canAdd?:boolean; children?:ReactNode; onFocus?:()=>void }) {
  const [extra,setExtra]=useState(false),[draw,setDraw]=useState(false);
  const options=optionsFrom(line), steps=line.k==='path'?line.steps!:options[0]?.steps??[defaultStep()];
  const setSteps=(next:MoveStep[],again:boolean)=>{
    if(line.k==="own"&&next.length===1&&next[0].direction.kind==="absolute"&&!next[0].stop&&!next[0].take&&!next[0].over){
      const s=next[0],sameDir=JSON.stringify(s.direction)===JSON.stringify(steps[0].direction),d=s.direction as {kind:"absolute";dir:import('@/game/customMovement').StepDirAbs};
      const dir=sameDir?line.v.dir:dirFrom(dirsOf(d.dir==='any-8'?'all':d.dir==='any-orth'?'orth':d.dir==='any-diag'?'diag':d.dir));
      const far=s.distance==='unlimited'?'any':s.exact?`x${s.distance}`:String(s.distance);
      onChange({...line,v:{...line.v,far,dir,jump:s.hop?({behind:'hop',past:'past',take:'take',run:'run'}[s.hop]):s.jumps?'yes':'no'}});return;
    }
    const {again:_,...v}=line.v;onChange({...line,k:'path',steps:next,v:{...v,far:'steps',...(again?{again:'yes'}:{})}});
  };
  return <section className={`${CARD} space-y-2.5`} aria-label={`Move ${number}`} onFocusCapture={onFocus}>
    <div className="flex items-center justify-between"><h3 className="font-bold text-sm">Move {number}</h3><div className="flex gap-1"><Button variant="ghost" className="h-11 px-2 text-xs" onClick={()=>setDraw(true)}>Draw it</Button>{onRemove&&<Button variant="ghost" className="h-11 px-2 text-xs" onClick={onRemove}>Remove</Button>}</div></div>
    <StepsEditor steps={steps} again={line.v.again==='yes'} onChange={(ss,a)=>setSteps(ss,a)}/>
    <div className="grid grid-cols-2 gap-2">
      <div className="col-span-2"><p className="text-xs text-muted-foreground mb-1">At the destination</p><div className="flex gap-1" role="group" aria-label={`Move ${number} destination`}>{[['both','Move or take'],['move','Only move'],['take','Only take']].map(([id,t])=><button key={id} type="button" className="pick text-xs flex-1 px-1" aria-pressed={line.v.does===id} onClick={()=>onChange({...line,v:{...line.v,does:id}})}>{t}</button>)}</div></div>
      <label className="text-xs text-muted-foreground">Available<NativeSelect aria-label={`Move ${number} available`} value={line.v.when} onChange={e=>onChange({...line,v:{...line.v,when:e.target.value}})}><option value="any">Any time</option><option value="first">First move</option>{[0,2,3,4,5,6,8,10,15,20].map(n=><option key={n} value={n}>{n?`Every ${n} turns`:'Once a game'}</option>)}<option value="x2">Twice a game</option><option value="x3">Three times a game</option></NativeSelect></label>
    </div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" className="h-11 text-xs" disabled={!canAdd} onClick={onThen}>+ Then / when it takes</Button><Button variant="ghost" className="h-11 text-xs" aria-expanded={extra} onClick={()=>setExtra(!extra)}>More movement options</Button></div>
    {extra&&<Way line={line} open part="all" onOpen={()=>{}} onChange={onChange} me={me} own={own} always/>}
    {children}
    <p className="text-sm text-muted-foreground" role="status">{plainLine(line,{name:me.name})}</p>
    {draw&&<DrawPath steps={steps} onClose={()=>setDraw(false)} onUse={s=>{setSteps(s,false);setDraw(false);}}/>}
  </section>;
}
