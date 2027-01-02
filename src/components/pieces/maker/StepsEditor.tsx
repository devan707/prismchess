import { toast } from 'sonner';
import { useState } from 'react';
import { Plus, Trash2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/input';
import { ABSOLUTE_DIR_OPTIONS, RELATIVE_DIR_OPTIONS, type MoveStep, type StepDirAbs, type StepDirRel } from '@/game/customMovement';
import { MAX_RANGE } from '@/game/powers';
const MAX_STEPS = 6;
const DIRS: [StepDirAbs,string][] = [['NW','Forward left'],['N','Forward'],['NE','Forward right'],['W','Left'],['any-8','All directions'],['E','Right'],['SW','Back left'],['S','Back'],['SE','Back right']];
const arrows = ['↖','↑','↗','←','●','→','↙','↓','↘'];
export function StepsEditor({ steps, again, onChange }: { steps: MoveStep[]; again: boolean; onChange: (next: MoveStep[], again: boolean) => void }) {
  const [chosen, setChosen] = useState(0);
  const index = Math.min(chosen, steps.length-1), step = steps[index];
  if (!step) return null;
  const update = (patch: Partial<MoveStep>) => onChange(steps.map((s,i) => i===index ? {...s,...patch} : s), again);
  const add = () => { if (steps.length>=MAX_STEPS) return; const finite=steps.map(s=>s.distance==='unlimited'?{...s,distance:1}:s); if(steps.some(s=>s.distance==='unlimited')) toast.message('The first step is now 1 square. Only the last step can go any distance.'); onChange([...finite,{direction:{kind:'relative',rel:'any-perp'},distance:1,jumps:step.jumps,captures:true}],false); setChosen(steps.length); };
  const del = () => {
    const next=steps.filter((_,i)=>i!==index); if (!next.length) return;
    if (next[0].direction.kind!=='absolute') next[0]={...next[0],direction:{kind:'absolute',dir:'any-8'}};
    onChange(next,again); setChosen(Math.max(0,index-1));
  };
  const name=(s:MoveStep) => { const dir=s.direction; return (dir.kind==='absolute'?ABSOLUTE_DIR_OPTIONS.find(d=>d.value===dir.dir)?.label:RELATIVE_DIR_OPTIONS.find(d=>d.value===dir.rel)?.label)??'Direction'; };
  return <div className="space-y-2.5">
    <div role="tablist" aria-label="Movement steps" className="flex flex-wrap gap-1.5">
      {steps.map((s,i)=><button key={i} type="button" role="tab" aria-selected={index===i} aria-label={`Step ${i+1}`} className="pick min-h-11 text-xs" onClick={()=>setChosen(i)}><span className="font-bold">{i+1}</span> {name(s)} · {s.distance==='unlimited'?'Any':s.distance}</button>)}
      {steps.length<MAX_STEPS && <Button type="button" variant="outline" className="h-11 px-2" aria-label="Add a step" onClick={add}><Plus/></Button>}
    </div>
    <div role="tabpanel" aria-label={`Step ${index+1} settings`} className="min-h-[22rem] rounded-md border bg-background/40 p-3 space-y-2.5">
      <div className="flex items-center justify-between"><h4 className="text-sm font-bold">Step {index+1}</h4>{steps.length>1&&<Button variant="ghost" className="h-11 w-11 p-0" aria-label={`Remove step ${index+1}`} onClick={del}><Trash2/></Button>}</div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Direction</p>
          {index>0&&<NativeSelect aria-label="Direction reference" value={step.direction.kind} onChange={e=>update({direction:e.target.value==='absolute'?{kind:'absolute',dir:'any-8'}:{kind:'relative',rel:'any-perp'}})}><option value="absolute">From the piece</option><option value="relative">Turn from last step</option></NativeSelect>}
          {step.direction.kind==='absolute'?<><div role="group" aria-label="Step direction" className="grid grid-cols-3 gap-1">{DIRS.map(([d,n],i)=><button key={d} className="pick h-11 min-w-0 px-0" type="button" aria-label={n} title={n} aria-pressed={step.direction.kind==='absolute'&&step.direction.dir===d} onClick={()=>update({direction:{kind:'absolute',dir:d}})}>{arrows[i]}</button>)}</div><NativeSelect aria-label="Direction family" value={step.direction.dir} onChange={e=>update({direction:{kind:'absolute',dir:e.target.value as StepDirAbs}})}>{ABSOLUTE_DIR_OPTIONS.map(d=><option key={d.value} value={d.value}>{d.label}</option>)}</NativeSelect></>:<NativeSelect aria-label="Turn direction" value={step.direction.rel} onChange={e=>update({direction:{kind:'relative',rel:e.target.value as StepDirRel}})}>{RELATIVE_DIR_OPTIONS.map(d=><option key={d.value} value={d.value}>{d.label}</option>)}</NativeSelect>}
        </div>
        <div className="space-y-2">
          <label className="block text-xs text-muted-foreground">Distance<NativeSelect aria-label="Step distance" value={String(step.distance)} onChange={e=>update({distance:e.target.value==='unlimited'?'unlimited':+e.target.value})}>{Array.from({length:MAX_RANGE},(_,i)=><option key={i} value={i+1}>{i+1} {i?'squares':'square'}</option>)}{(index===steps.length-1)&&<option value="unlimited">Any distance</option>}</NativeSelect></label>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Step distance rule">
            <button type="button" className="pick text-xs" aria-pressed={steps.length===1?!step.exact:!!step.each} onClick={()=>update(steps.length===1?{exact:undefined,each:undefined}:{each:true})}>Up to</button>
            <button type="button" className="pick text-xs" aria-pressed={steps.length===1?!!step.exact:!step.each} onClick={()=>update(steps.length===1?{exact:true,each:undefined}:{each:undefined})}>Exactly</button>
          </div>
          <p className="text-xs text-muted-foreground">Pieces in the way</p><div className="flex flex-wrap gap-1"><button type="button" className="pick text-xs" aria-pressed={!step.jumps} onClick={()=>update({jumps:false,hop:undefined,over:undefined,whose:undefined})}>Block</button><button type="button" className="pick text-xs" aria-pressed={step.jumps} onClick={()=>update({jumps:true,hop:undefined,whose:undefined})}>Jump</button></div>
        </div>
      </div>
      {steps.length>1&&index<steps.length-1&&<div><p className="mb-1 text-xs text-muted-foreground">On this step's last square</p><label className="inline-flex min-h-11 items-center gap-2 text-sm mr-3"><input type="checkbox" checked={!!step.stop} onChange={e=>update({stop:e.target.checked||undefined})}/>May stop here</label><label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={!!step.take} onChange={e=>update({take:e.target.checked||undefined})}/>May take here</label></div>}
      {steps.length===1&&step.jumps&&<label className="flex min-h-11 gap-2 items-center text-sm"><input type="checkbox" checked={!!step.over} onChange={e=>update({over:e.target.checked||undefined})}/>Needs a piece to jump over</label>}
    </div>
    {steps.length>1&&<label className="flex min-h-11 gap-2 items-center text-sm"><input type="checkbox" checked={again} disabled={steps.some(s=>!s.jumps||s.stop||s.take||s.each||s.distance==='unlimited')} onChange={e=>onChange(steps,e.target.checked)}/>Repeat this path in a line</label>}
  </div>;
}
