const root=process.argv[2];
const {PIECE_LIBRARY}=await import(root+"/src/game/pieces.ts");
const {allLegalMoves,applyMoveToBoard}=await import(root+"/src/game/moves.ts");
const seen=new Map<string,string>();let n=0;
const ids=Object.keys(PIECE_LIBRARY).filter(i=>i!=="J"&&i!=="K");
const rnd=()=>Math.random();
const orphans=(b:any)=>{let o=0;for(const row of b){let run=0,col="";for(const p of [...row,null]){if(p&&p.id==="J"&&p.color===col)run++;else{o+=run%2;run=p&&p.id==="J"?1:0;col=p?.color??"";}}}return o;};
for(let g=0;g<6000;g++){
 const b:any=Array.from({length:8},()=>Array(8).fill(null));
 const put=(id:string,c:string)=>{for(let k=0;k<50;k++){const r=rnd()*8|0,x=rnd()*8|0;if(!b[r][x]){b[r][x]={id,color:c};return;}}};
 for(const c of ["w","b"])for(let k=0;k<3;k++){const r=rnd()*8|0,x=rnd()*7|0;if(!b[r][x]&&!b[r][x+1]){b[r][x]={id:"J",color:c};b[r][x+1]={id:"J",color:c};}}
 put("K","w");put("K","b");for(let k=0;k<6;k++)put(ids[rnd()*ids.length|0],"w");for(let k=0;k<3;k++)put(ids[rnd()*ids.length|0],"b");
 const st:any={board:b,turn:"w",history:[],registry:PIECE_LIBRARY,corpses:[],reserves:{w:{},b:{}}};
 let ms:any[]=[];try{ms=allLegalMoves(st,"w");}catch(e){seen.set("ERR "+e,"");continue;}
 for(const m of ms){n++;const a=applyMoveToBoard(b,m);if(orphans(a)>orphans(b)){const k=`${m.piece.id} ${m.kind??"normal"} takes ${m.captured?.id}`;seen.set(k,String(+(seen.get(k)??0)+1));}}
}
console.log(root,n,[...seen]);
