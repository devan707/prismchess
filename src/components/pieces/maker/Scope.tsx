import { NativeSelect } from '@/components/ui/input';
import { isWay, type Line } from '@/game/sentences';
export function Scope({line,lines,onChange}:{line:Line;lines:Line[];onChange:(l:Line)=>void}) {
 return <label className="block mt-2 text-xs text-muted-foreground">Applies to<NativeSelect aria-label="Applies to move" value={line.v.moveIds??''} onChange={e=>onChange({...line,v:{...line.v,moveIds:e.target.value}})}><option value="">All moves</option>{lines.filter(isWay).map((l,i)=><option key={l.id??i} value={l.id??`move-${i+1}`}>Move {i+1}</option>)}</NativeSelect></label>;
}
