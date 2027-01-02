import { expect, test } from 'bun:test';
import { build,line,START_WAYS,linesOf,sameRules } from '../src/game/sentences';
import { initialStateFromDesign,applyMove } from '../src/game/rules';
import { legalMovesFrom } from '../src/game/moves';
import { coreSupports } from '../src/game/ai/core';
import type { PieceDef,GameState,Move } from '../src/game/types';
const from={r:3,c:3};
function board(d:Partial<PieceDef>,enemies:number[][]=[]):GameState { return initialStateFromDesign({rows:8,cols:8,customPieces:[{id:'u:t',name:'Test',glyph:'T',facesForward:true,...d}],placements:[{pieceId:'u:t',color:'w',...from},...enemies.map(([r,c])=>({pieceId:'P',color:'b' as const,r,c}))],reserves:{w:{},b:{}}}); }
const way={id:'a',condition:'none' as const,kind:'move-or-capture' as const,steps:[{direction:{kind:'absolute' as const,dir:'N' as const},distance:1,jumps:false,captures:true}]};
function go(s:GameState,r:number,c:number):GameState {const f=s.pendingHand??from;const m=legalMovesFrom(s,f).find(m=>m.to.r===r&&m.to.c===c);expect(m).toBeDefined();return applyMove(s,m!);}
test('mixed jumps are respected per step and may stop partway',()=>{
 const o={...way,steps:[{...way.steps[0],distance:2,jumps:true,stop:true as const},{...way.steps[0],direction:{kind:'relative' as const,rel:'perp-cw' as const},jumps:false}]};
 const s=board({options:[o]},[[4,3]]);const m=legalMovesFrom(s,from);expect(m.some(m=>m.to.r===5&&m.to.c===3)).toBe(true);expect(m.some(m=>m.to.r===5&&m.to.c===4)).toBe(true);expect(coreSupports(s)).toBe(false);
});
test('takes at an intermediate step and continues, recording the victim',()=>{
 const o={...way,steps:[{...way.steps[0],take:true as const},{...way.steps[0]}]};
 const s=board({options:[o]},[[4,3]]); const m=legalMovesFrom(s,from).find(m=>m.to.r===5&&m.to.c===3);expect(m?.captured?.id).toBe('P');const n=applyMove(s,m!);expect(n.board[4][3]).toBeNull();expect(n.board[5][3]?.id).toBe('u:t');
});
test('a required Drill has two extra moves and cannot pass',()=>{
 let s=board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after',order:1,count:2,must:true}]});
 s=go(s,4,3);expect(s.turn).toBe('w');expect(legalMovesFrom(s,s.pendingHand!).some(m=>m.kind==='handPass')).toBe(false);s=go(s,5,3);expect(s.turn).toBe('w');s=go(s,6,3);expect(s.turn).toBe('b');expect(s.pendingActions).toBeUndefined();
});
test('reject a mandatory sequence with no room for its remaining moves',()=>{
 const s=board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after',order:1,count:2,must:true}]});s.board[6][3]={id:'P',color:'w'};expect(legalMovesFrom(s,from)).toHaveLength(0);
});
test('ability triggers only from its named move',()=>{
 const def={options:[way,{...way,id:'b',steps:[{...way.steps[0],direction:{kind:'absolute' as const,dir:'E' as const}}]}],abilities:[{does:'again' as const,reach:'next' as const,every:1,when:'after' as const,order:1,moveIds:['a']}]};
 expect(go(board(def),4,3).turn).toBe('w');expect(go(board(def),3,4).turn).toBe('b');
});
test('advanced authoring survives saving and reopening',()=>{
 const l={...line('own'),id:'a'};const d={id:'u:t',name:'T',glyph:'T',...build([l,line('again',{when:'after',next:'any',order:'1',count:'2',must:'yes',moveIds:'a'})],false)};
 expect(sameRules(build(linesOf(d).lines,false),d)).toBe(true);expect(d.abilities?.[0].count).toBe(2);
});
test('ordered move, shoot, move uses both actions without changing sides between them',()=>{
 let s=board({options:[way],abilities:[{does:'fire',reach:'line',dir:'E',min:1,max:3,hits:'one',every:1,when:'after',order:1},{does:'again',reach:'next',every:1,when:'after',order:2}]},[[4,5]]);
 s=go(s,4,3);expect(s.pendingUse).toBe(0);const m=legalMovesFrom(s,s.pendingHand!).find(m=>m.to.c===5);expect(m?.kind).toBe('powerFire');s=applyMove(s,m!);expect(s.pendingUse).toBe(1);expect(s.turn).toBe('w');s=go(s,5,3);expect(s.turn).toBe('b');
});
test('armor stops intermediate capture and a friendly piece blocks it',()=>{
 const o={...way,steps:[{...way.steps[0],take:true as const},{...way.steps[0]}]};
 const s=board({options:[o]},[[4,3]]);s.board[4][3]!.shield=2;expect(legalMovesFrom(s,from).some(m=>m.to.r===5)).toBe(false);
 s.board[4][3]={id:'P',color:'w'};expect(legalMovesFrom(s,from).some(m=>m.to.r===5)).toBe(false);
});
test('same-square alternative is selected exactly and accepted by the referee', async()=>{
 const { moveFor,isChoice }=await import('../src/game/choose');const {refereeMove}=await import('../src/lib/match-rules');
 const s=board({options:[way,{...way,id:'b'}],abilities:[{does:'again',reach:'next',every:1,when:'after',moveIds:['a']}]});
 const choice=moveFor(s,from,{r:4,c:3});expect(choice&&isChoice(choice)).toBe(true);
 const picked=moveFor(s,from,{r:4,c:3},undefined,(choice as import('../src/game/choose').Choice).options[1]) as Move;expect(picked.moveId).toBe('b');
 const d={rows:8,cols:8,customPieces:[s.registry['u:t']],placements:[{pieceId:'u:t',color:'w' as const,...from}],reserves:{w:{},b:{}}};const got=refereeMove(d,[],picked,'w');expect(got.ok&&got.move.moveId).toBe('b');
});
test('shared search plays advanced positions and the packed engine declines them',async()=>{
 const {runSearch}=await import('../src/game/ai/search');const s=board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after',order:1,count:2,must:true}]});expect(coreSupports(s)).toBe(false);const r=runSearch(s,{difficulty:'easy',budgetMs:50,maxDepth:1});expect(r.move).not.toBeNull();expect(legalMovesFrom(s,from).some(m=>m.to.r===r.move!.to.r)).toBe(true);
});
test('older path order, unlimited jumps and original shot timing round-trip unchanged',()=>{
 const d={id:'u:t',name:'T',glyph:'T',options:[{...way,steps:[{...way.steps[0],distance:'unlimited' as const,jumps:true}]}],rangedCapture:{spec:{leaps:[{dr:2,dc:1}]},timing:'before' as const}};
 expect(sameRules(build(linesOf(d).lines,false),d)).toBe(true);
});
test('on-capture transformation may be scoped to one move',()=>{
 const s=board({options:[way,{...way,id:'b',steps:[{...way.steps[0],direction:{kind:'absolute' as const,dir:'E' as const}}]}],abilities:[{does:'grow',pieces:['Q'],reach:'next',every:1,moveIds:['a']}]},[[4,3],[3,4]]);
 const a=legalMovesFrom(s,from).find(m=>m.to.r===4);const b=legalMovesFrom(s,from).find(m=>m.to.c===4);expect(a?.shapeshiftTo).toBe('Q');expect(b?.shapeshiftTo).toBeUndefined();
});
test('four abilities are rejected, never silently truncated',async()=>{
 const {problemWith}=await import('../src/game/sentences');expect(problemWith([line('own'),...Array.from({length:4},()=>line('magic'))],false)).toContain('3 abilities');
});
test('three ordered actions and skipping one preserves a required action',()=>{
 let s=board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after',order:1},{does:'again',reach:'next',every:1,when:'after',order:2,must:true},{does:'again',reach:'next',every:1,when:'after',order:3}]});
 s=go(s,4,3);const pass=legalMovesFrom(s,s.pendingHand!).find(m=>m.kind==='handPass');expect(pass).toBeDefined();s=applyMove(s,pass!);expect(s.pendingUse).toBe(1);expect(legalMovesFrom(s,s.pendingHand!).some(m=>m.kind==='handPass')).toBe(false);s=go(s,5,3);expect(s.pendingUse).toBe(2);s=go(s,6,3);expect(s.turn).toBe('b');
});
test('queue and legal choices survive serialization between actions',()=>{
 const s=go(board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after',order:1,count:2,must:true}]}),4,3);const copy=JSON.parse(JSON.stringify(s));expect(legalMovesFrom(copy,copy.pendingHand)).toEqual(legalMovesFrom(s,s.pendingHand!));
});
test('legacy follow-ups do not acquire an ordered queue',()=>{
 const s=go(board({options:[way],abilities:[{does:'again',reach:'next',every:1,when:'after'}]}),4,3);expect(s.pendingUse).toBe(0);expect(s.pendingActions).toBeUndefined();
});
test('intermediate up-to distance offers each shorter landing, even without stop or capture',()=>{
 const o={...way,steps:[{...way.steps[0],distance:3,each:true},{...way.steps[0],direction:{kind:'absolute' as const,dir:'E' as const}}]};const s=board({options:[o]});expect(coreSupports(s)).toBe(false);expect(legalMovesFrom(s,from).filter(m=>m.to.c===4).map(m=>m.to.r)).toEqual([4,5,6]);
});
test('two intermediate victims are both removed and recorded',()=>{
 const o={...way,steps:[{...way.steps[0],take:true as const},{...way.steps[0],take:true as const},{...way.steps[0]}]};const s=board({options:[o]},[[4,3],[5,3]]);const m=legalMovesFrom(s,from).find(m=>m.to.r===6);expect(m?.took).toHaveLength(1);const n=applyMove(s,m!);expect(n.board[4][3]).toBeNull();expect(n.board[5][3]).toBeNull();
});
test('removing a move removes only its linked abilities, not other moves or global abilities',async()=>{
 const {withoutLine}=await import('../src/game/sentences');const a={...line('own'),id:'a'},b={...line('own'),id:'b'},t=line('again',{moveIds:'a'}),g=line('magic');expect(withoutLine([a,b,t,g],0)).toEqual([b,g]);
});
test('very broad new step chains are rejected before enumeration',async()=>{
 const {compileOption}=await import('../src/game/customMovement');const o={...way,steps:Array.from({length:6},()=>({...way.steps[0],direction:{kind:'absolute' as const,dir:'any-8' as const},distance:15,each:true}))};expect(compileOption(o).error).toContain('Narrow');
});
test('drawing a clockwise turn keeps that same shape in all starting directions',async()=>{
 const {drawnSteps}=await import('../src/components/pieces/maker/DrawPath');const {compileOption}=await import('../src/game/customMovement');const fixed=drawnSteps([{r:4,c:4},{r:4,c:5},{r:5,c:5}],false),all=drawnSteps([{r:4,c:4},{r:4,c:5},{r:5,c:5}],true);expect(compileOption({...way,steps:fixed}).spec.leaps?.[0]).toMatchObject({dr:1,dc:1});expect(compileOption({...way,steps:all}).spec.leaps?.some(l=>l.dr===1&&l.dc===1)).toBe(true);
});
