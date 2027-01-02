import { NativeSelect, Input } from '@/components/ui/input';
import { setPart, rangeOf, type Line } from '@/game/sentences';
export function AttackQuick({line,onChange}:{line:Line;onChange:(l:Line)=>void}) {
 const v=line.v,[min,max]=rangeOf(v.far??'1-3');const set=(p:string,s:string)=>onChange(setPart(line,p,s));
 if(v.when==='hit'||v.hit==='pick'||v.hit==='self')return null;
 return <div className="grid grid-cols-2 gap-2 mt-2">
   <label className="text-xs text-muted-foreground">Direction<NativeSelect aria-label="Attack direction" value={v.dir} onChange={e=>set('dir',e.target.value)}>{[['orth','Straight'],['diag','Diagonally'],['all','All directions'],['fwd','Forward'],['fdiag','Diagonally forward'],['back','Back'],['side','Sideways']].map(([id,t])=><option key={id} value={id}>{t}</option>)}</NativeSelect></label>
   <label className="text-xs text-muted-foreground">Hits<NativeSelect aria-label="Attack targets" value={v.hit} onChange={e=>set('hit',e.target.value)}><option value="one">One enemy</option><option value="line">Every enemy in line</option><option value="blast">A blast</option></NativeSelect></label>
   <label className="text-xs text-muted-foreground">From squares<Input aria-label="Attack minimum distance" type="number" min={1} max={15} value={min} onChange={e=>{const n=Math.max(1,Math.min(15,+e.target.value));set('far',`${n}-${Math.max(n,max??15)}`);}}/></label>
   <label className="text-xs text-muted-foreground">To squares<Input aria-label="Attack maximum distance" type="number" min={min} max={15} value={max??15} onChange={e=>set('far',`${min}-${Math.max(min,Math.min(15,+e.target.value))}`)}/></label>
 </div>;
}
