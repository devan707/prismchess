import {ok,C,LINE,P,h,d,col,t,T,im,piece,icon,btn,card,chosen,sq,board,slider,bar,tabs,credits,row,pill,uri,screen,GLASS,MAIN} from "./lib.mjs";
const K="looks/",SEA={K:K+"animals/octopus",Q:K+"weird/umbrella-jellyfish",R:K+"animals/crab",B:K+"weird/anglerfish",N:K+"animals/shark-leaping",P:K+"animals/turtle"};
const M=Object.fromEntries([..."KQRBNP"].map(p=>[p,"sets/marble/"+p]));
const NAMES={K:"King",Q:"Queen",R:"Rook",B:"Bishop",N:"Knight",P:"Pawn"};
const WATER={hue:203,amount:.85,outline:.3,line:"#e6f2fa",glow:.35,light:"#9ccfff",by:{black:{line:"#86aabd",glow:.18}}};
const MIX={...M,K:SEA.K,R:SEA.R,N:SEA.N};
const logo=await uri("logo-small.webp",72),word=await uri("wordmark.webp",300);
const only=process.argv[2]?.split(",");const go=async(n,f,o)=>{if(!only||only.includes(n))await screen(n,await f(),o)};
const home=d({alignItems:"center",height:56,padding:"0 12px",gap:9,borderBottom:`1px solid ${C.edge}`,backgroundColor:ok(.175,.01,215,.75)},im(logo,34),im(word,128,22,{objectFit:"contain"}),d({flex:1}),icon("Bell",20),d({width:40,height:40,marginLeft:10,borderRadius:2,border:`1px solid ${C.input}`,alignItems:"center",justifyContent:"center"},icon("User",18)));
const seg=(on,...o)=>d({gap:8},...o.map((x,i)=>i===on?chosen({flex:1,height:44},{alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:600},x):d({flex:1,height:44,alignItems:"center",justifyContent:"center",borderRadius:4,border:`1px solid ${C.input}`,fontSize:14,fontWeight:500,color:C.soft,backgroundColor:C.bg},x)));
const strip=async(set,o,px=44,theme="stone",ids="KnRq")=>{const a=[];let i=0;for(const c of ids){const w=c===c.toUpperCase(),s=await sq(px,i%2===0,theme);a.push(d({position:"relative",width:px,height:px,alignItems:"center",justifyContent:"center"},im(s.src,px,px,{position:"absolute",left:0,top:0}),piece(await P(set[c.toUpperCase()],w?"white":"black",px*.86,o))));i++}return d({},...a)};
const setTile=async(name,set,o,theme,on,tag)=>{const inn=[await strip(set,o,42,theme),d({alignItems:"center",justifyContent:"space-between",padding:"7px 8px",width:168},t(12,name,{fontWeight:500}),on?icon("Check",14):tag?icon(tag,13,C.soft):null)];return on?chosen({width:172,flexDirection:"column"},{flexDirection:"column",overflow:"hidden",flex:"none",alignItems:"center"},...inn):d({width:176,padding:1,flexDirection:"column",borderRadius:6,border:`1px solid ${C.edge}`,backgroundColor:C.bg,overflow:"hidden",alignItems:"center"},...inn)};
const pad=(gap,...k)=>col({padding:"14px 12px",gap},...k);
const two=async(set,o,size=58,theme="stone",mark)=>board([await Promise.all([..."KQRBNP"].map(p=>P(set[p],"black",size*.86,typeof o==="function"?o(p):o))),await Promise.all([..."KQRBNP"].map(p=>P(set[p],"white",size*.86,typeof o==="function"?o(p):o)))],size,theme,mark);
const tileP=async(ref,name,line,o,on)=>{const inn=[d({height:56,backgroundColor:C.tile,alignItems:"center",justifyContent:"center",borderRadius:2,gap:2},piece(await P(ref,"white",48,o)),piece(await P(ref,"black",48,o))),t(13,name,{fontWeight:600,justifyContent:"center",marginTop:5}),t(12,line,{color:C.soft,justifyContent:"center"})];return on?chosen({width:113,flexDirection:"column"},{flexDirection:"column",flex:"none",padding:4},...inn):card({width:105,flexDirection:"column",padding:5},...inn)};

// 1 where it lives: Create
await go("create",async()=>{
 const big=(ic,a,b)=>card({flex:1,height:104,flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4},icon(ic,27,C.pearl),T(14,a),t(12,b,{color:C.soft}));
 return [home,pad(16,T(23,"Create"),
  col({gap:10},d({gap:10},big("Hammer","Design a game","Board and pieces"),big("Crown","Design a piece","How it moves and looks")),
   chosen({},{alignItems:"center",padding:12,gap:12},await strip(SEA,WATER,38,"stone","KnQ"),col({flex:1,gap:1},T(15,"Make a chess set"),t(13,"Your own look, for any game",{color:C.soft,lineHeight:1.3})),icon("ChevronRight",18,C.soft))),
  T(17,"Your games and pieces"),
  d({gap:6},...["Games","Pieces","Sets","Liked"].map((x,i)=>i===2?chosen({flex:1,height:42},{alignItems:"center",justifyContent:"center",fontWeight:600},x):d({flex:1,height:42,alignItems:"center",justifyContent:"center",border:`1px solid ${C.input}`,borderRadius:2,color:C.soft,backgroundColor:C.bg},x))),
  card({flexDirection:"column"},
   d({alignItems:"center",padding:10,gap:10},await strip(SEA,WATER,34),col({flex:1},T(15,"Deep Sea"),t(12,"Only you · in use",{color:C.soft})),icon("MoreHorizontal".replace("MoreHorizontal","ellipsis"),20,C.soft)),
   d({height:1,backgroundColor:C.edge}),
   d({alignItems:"center",padding:10,gap:10},await strip(M,{hue:340,amount:.7},34),col({flex:1},T(15,"Rose Garden"),t(12,"Shared · used by 12",{color:C.soft})),icon("ellipsis",20,C.soft)))),
  tabs("Create")]});

// 2 Looks
await go("looks",async()=>{
 const back=await Promise.all([..."RNBQKBNR"].map(p=>P(SEA[p],"black",36,WATER))),bp=await P(SEA.P,"black",36,WATER),wp=await P(SEA.P,"white",36,WATER),fr=await Promise.all([..."RNBQKBNR"].map(p=>P(SEA[p],"white",36,WATER)));const e=Array(8).fill(null);
 return [d({alignItems:"center",justifyContent:"space-between",height:58,padding:"0 14px"},T(20,"Looks"),btn("Done",null,"main",{height:40,padding:"0 22px"})),
  d({justifyContent:"center"},await board([back,Array(8).fill(bp),e,e,e,e,Array(8).fill(wp),fr],38)),
  d({height:1,marginTop:12,backgroundColor:C.edge}),
  pad(9,T(16,"Your sets"),
   d({gap:10,flexWrap:"wrap"},await setTile("Deep Sea",SEA,WATER,"stone",true),
    d({width:176,height:77,borderRadius:6,border:`1px dashed ${C.input}`,alignItems:"center",justifyContent:"center",gap:8},icon("Plus",18,C.pearl),t(14,"Make a set",{fontWeight:600}))),
   T(16,"From players",{marginTop:6}),
   d({gap:10},await setTile("Violet Marble",M,{hue:275,amount:.75,outline:.2,line:"#f0e8ff"},"night"),await setTile("Old Gold",M,{hue:42,amount:.9},"walnut")),
   T(16,"Chess set",{marginTop:6}),
   d({gap:10},await setTile("Emerald",Object.fromEntries([..."KQRBNP"].map(p=>[p,"sets/emerald/"+p])),{},"slate"),await setTile("Deep prism",Object.fromEntries([..."KQRBNP"].map(p=>[p,"sets/deep-prism/"+p])),{},"stone")))]});

// 3 set maker
await go("maker",async()=>[bar("Your set",credits(7)),
 pad(13,
  d({height:46,alignItems:"center",padding:"0 13px",borderRadius:2,border:`1px solid ${C.input}`,backgroundColor:C.bg,gap:8},T(17,"Deep Sea",{flex:1}),icon("Pencil",16,C.soft)),
  d({justifyContent:"center"},await two(MIX,{},61)),
  d({gap:8},d({flex:1,height:48,alignItems:"center",padding:"0 12px",borderRadius:4,border:`1px solid ${C.edge}`,backgroundColor:C.card},col({flex:1},t(11,"Started from",{color:C.soft,lineHeight:1.2}),t(14,"Marble",{fontWeight:600,lineHeight:1.3})),icon("ChevronDown",16,C.soft)),d({flex:1,height:48,alignItems:"center",padding:"0 12px",borderRadius:4,border:`1px solid ${C.edge}`,backgroundColor:C.card},col({flex:1},t(11,"Board",{color:C.soft,lineHeight:1.2}),t(14,"Stone",{fontWeight:600,lineHeight:1.3})),icon("ChevronDown",16,C.soft))),
  col({gap:8},T(16,"Tap a piece to change it"),d({flexWrap:"wrap",gap:7.5},await tileP(MIX.K,"King","Octopus",{}),await tileP(MIX.Q,"Queen","Marble",{}),await tileP(MIX.R,"Rook","Crab",{}),await tileP(MIX.B,"Bishop","Marble",{}),await tileP(MIX.N,"Knight","Shark",{}),await tileP(MIX.P,"Pawn","Marble",{}))),
  col({gap:8},T(16,"Or change them all"),d({gap:8},btn("Style the set","Palette","plain",{flex:1}),btn("Make with AI","Sparkles","plain",{flex:1})))),
 d({position:"absolute",left:12,right:12,bottom:14},btn("Save",null,"main",{flex:1,height:52,fontSize:16}))]);

// 4 swap one piece
await go("swap",async()=>{
 const look=async(r)=>d({width:81,height:54,backgroundColor:C.tile,borderRadius:2,alignItems:"center",justifyContent:"center"},piece(await P(K+r,"white",40)),piece(await P(K+r,"black",40)));
 return [bar("Your set",credits(7)),pad(13,d({height:46}),d({justifyContent:"center"},await two(MIX,{},61,"stone",[1,3]))),
 d({position:"absolute",left:0,top:0,width:390,height:844,backgroundColor:"rgba(0,0,0,.5)"}),
 col({position:"absolute",left:0,right:0,bottom:0,padding:"18px 14px 20px",gap:11,backgroundColor:C.pop,borderTop:`1px solid ${C.input}`,borderRadius:"12px 12px 0 0"},
  d({alignItems:"center",gap:12},d({backgroundColor:C.tile,borderRadius:4,padding:"3px 4px"},piece(await P(M.B,"white",44)),piece(await P(M.B,"black",44))),col({flex:1},T(19,"Bishop"),t(13,"Only its look changes.",{color:C.soft})),icon("X",20,C.soft)),
  card({flexDirection:"column",padding:12,gap:10},d({alignItems:"center",gap:12},icon("images",21),col({flex:1},t(15,"Pick from the gallery",{fontWeight:600}),t(13,"154 looks, free",{color:C.soft})),icon("ChevronRight",18,C.soft)),d({gap:6},await look("weird/anglerfish"),await look("animals/cobra"),await look("weird/candle"),await look("animals/owl"))),
  row("image-plus","Use your own picture","A photo or a drawing, free"),
  row("Sparkles","Make one with AI","Describe it and we draw it",t(13,"1 credit",{color:C.pearl,fontWeight:600})),
  row("Palette","Change its colors","Color, outline, glow and size, free"),
  row("Undo","Put the Marble bishop back",null,d({})))]});

// 5, 6 editor
const chips=(...a)=>d({gap:7,flexWrap:"wrap"},...a.map(([x,on])=>on?chosen({height:38},{alignItems:"center",padding:"0 12px",fontSize:13,fontWeight:600},x):pill(x,{height:38})));
const hues=`linear-gradient(90deg, #cfd3d8 0%, #cfd3d8 7%, ${[0,42,90,150,203,250,300,345].map((x,i)=>`hsl(${x},38%,66%) ${12+i*12.5}%`).join(", ")})`;
const aiRow=(whole)=>col({gap:8},d({alignItems:"center"},T(16,"Change it with AI",{flex:1}),t(13,whole?"6 credits a tap":"1 credit a tap",{color:C.pearl,fontWeight:600})),d({gap:7,flexWrap:"wrap"},...["Bolder lines","Simpler","More detail"].map(x=>d({height:42,alignItems:"center",padding:"0 13px",borderRadius:2,fontSize:14,fontWeight:600,gap:6,...GLASS},x))),d({height:44,alignItems:"center",padding:"0 13px",borderRadius:2,border:`1px solid ${C.input}`,backgroundColor:C.bg},t(14,whole?"Or say it: make them look older":"Or say it: open its mouth wider",{color:C.soft})));
const sliders=col({},slider("Color",.53,{track:hues,val:"Sea"}),slider("Outline",.3,{val:"Thin"}),slider("Glow",.35,{val:"Soft"}),slider("Size",.55,{val:"Normal"}));
const foot=(a,b)=>d({position:"absolute",left:12,right:12,bottom:14,gap:8},btn(a,"Undo","plain",{width:120,height:52}),btn(b,null,"main",{flex:1,height:52,fontSize:16}));
await go("edit-one",async()=>{const s=150,l=await sq(s,true),k=await sq(s,false);const on=(x,c)=>P(SEA.N,c,s*.84,WATER).then(p=>d({position:"relative",width:s,height:s,alignItems:"center",justifyContent:"center"},im(x.src,s,s,{position:"absolute",left:0,top:0}),piece(p)));
 return [bar("Knight",credits(7)),pad(14,seg(0,"This piece","Whole set"),d({justifyContent:"center"},d({borderRadius:6,overflow:"hidden",border:`1px solid ${C.edge}`},await on(l,"white"),await on(k,"black"))),
 col({gap:8},d({alignItems:"center"},T(16,"Ready-made",{flex:1}),t(13,"Free",{color:C.soft})),chips(["Plain"],["Moonlit"],["Sea glow",1],["Old gold"])),sliders,aiRow(false)),foot("Undo","Use it")]});
await go("edit-set",async()=>[bar("Deep Sea",credits(7)),pad(14,seg(1,"This piece","Whole set"),d({justifyContent:"center"},await two(SEA,WATER,61)),
 t(13,"White stays light and Black stays dark, so you can always tell them apart.",{color:C.soft}),
 col({gap:8},d({alignItems:"center"},T(16,"Ready-made",{flex:1}),t(13,"Free",{color:C.soft})),chips(["Plain"],["Moonlit"],["Sea glow",1],["Old gold"])),sliders,aiRow(true)),foot("Undo","Use it on all six")]);

// 7 AI one, 8 result, 9 AI set
const meter=(left,after)=>col({gap:6},d({gap:4},...Array.from({length:10},(_,i)=>d({flex:1,height:7,borderRadius:3,backgroundColor:i<left?C.pearl:C.muted,...(i<left?{backgroundImage:LINE}:{})}))),d({justifyContent:"space-between"},t(13,`${left} of 10 left this week`,{fontWeight:600}),t(13,"10 again on Monday",{color:C.soft})));
const like=async(on)=>{const o=[["My set",SEA.N,WATER],["Marble",M.N,{}],["Crystal","sets/crystal/N",{}],["Deep prism","sets/deep-prism/N",{}]],a=[];for(let i=0;i<4;i++){const inn=[d({height:54,alignItems:"center",justifyContent:"center",backgroundColor:C.tile,borderRadius:2},piece(await P(o[i][1],"white",46,o[i][2]))),t(12,o[i][0],{justifyContent:"center",marginTop:5,fontWeight:500})];a.push(i===on?chosen({flex:1,flexDirection:"column"},{flexDirection:"column",padding:"3px 3px 5px"},...inn):card({flex:1,flexDirection:"column",padding:"4px 4px 6px"},...inn))}return d({gap:7},...a)};
const say=(text,hh=62)=>col({height:hh,padding:12,borderRadius:2,border:`1px solid ${C.input}`,backgroundColor:C.bg},t(15,text,{lineHeight:1.45}));
await go("ai-one",async()=>[bar("Make with AI",credits(7)),pad(17,seg(0,"One piece","Whole set"),
 row(piece(await P(M.B,"white",38,WATER)),"Bishop","This is the piece you're drawing",icon("ChevronDown",18,C.soft)),
 col({gap:8},T(16,"What should it look like?"),say("An anglerfish with a glowing lure"),d({gap:7},pill("A raven"),pill("A lantern"),pill("Surprise me"))),
 col({gap:8},T(16,"In what style?"),await like(0)),
 t(13,"You get a light one and a dark one, on a chess base, with the background gone.",{color:C.soft}),
 card({flexDirection:"column",padding:13},meter(7))),
 d({position:"absolute",left:12,right:12,bottom:14},btn("Make it · 1 credit","Sparkles","main",{flex:1,height:52,fontSize:16}))]);
await go("ai-result",async()=>{const s=172;const on=async(li,c)=>{const x=await sq(s,li);return d({position:"relative",width:s,height:s,alignItems:"center",justifyContent:"center"},im(x.src,s,s,{position:"absolute",left:0,top:0}),piece(await P(SEA.B,c,s*.86,WATER)))};
 return [bar("Your new bishop",credits(6)),pad(16,d({justifyContent:"center"},d({borderRadius:6,overflow:"hidden",border:`1px solid ${C.edge}`},await on(true,"white"),await on(false,"black"))),
 t(14,"An anglerfish with a glowing lure",{color:C.soft,justifyContent:"center"}),
 btn("Use it in Deep Sea",null,"main",{height:52,fontSize:16}),
 col({gap:9},row("Palette","Change its colors","Free, and you can undo it"),row("Wand2","Ask for a change","Keep this one, fix one thing",t(13,"1 credit",{color:C.pearl,fontWeight:600})),row("RefreshCw","Try the same idea again","You keep both",t(13,"1 credit",{color:C.pearl,fontWeight:600}))),
 col({gap:8},T(16,"In your set, at real size"),d({justifyContent:"center"},await two({...SEA,Q:M.Q,P:M.P},WATER,44))),
 t(13,"It's kept under My pictures, so you can use it again. If a picture fails, the credit comes back.",{color:C.soft}))]});
await go("ai-set",async()=>[bar("Make with AI",credits(7)),pad(16,seg(1,"One piece","Whole set"),
 col({gap:8},T(16,"One idea for the whole set"),say("Creatures of the deep sea. Dark, elegant, a little eerie.",44),d({gap:7},pill("Roman legion"),pill("Night garden"),pill("Machines"))),
 col({gap:8},T(16,"In what style?"),await like(2)),
 col({gap:8},T(16,"Who is who"),t(13,"We suggest a creature for each piece. Tap one to change it first.",{color:C.soft}),d({flexWrap:"wrap",gap:7},...[["King","Octopus"],["Queen","Jellyfish"],["Rook","Crab"],["Bishop","Anglerfish"],["Knight","Shark"],["Pawn","Turtle"]].map(([a,b])=>d({width:153,height:40,alignItems:"center",padding:"0 11px",gap:8,borderRadius:4,border:`1px solid ${C.edge}`,backgroundColor:C.card},t(13,a,{color:C.soft,width:48}),t(14,b,{fontWeight:600,flex:1}),icon("Pencil",13,C.soft))))),
 card({flexDirection:"column",padding:13},meter(7))),
 d({position:"absolute",left:12,right:12,bottom:14},btn("Make all six · 6 credits","Sparkles","main",{flex:1,height:52,fontSize:16}))]);

// 10 save
const radio=(ic,a,b,on)=>on?chosen({},{alignItems:"center",gap:12,padding:"11px 12px"},icon(ic,21),col({flex:1},t(15,a,{fontWeight:600}),t(13,b,{color:C.soft,lineHeight:1.35})),icon("Check",18)):card({alignItems:"center",gap:12,padding:"12px 13px"},icon(ic,21),col({flex:1},t(15,a,{fontWeight:600}),t(13,b,{color:C.soft,lineHeight:1.35})));
const sw=(a,b,on)=>d({alignItems:"center",gap:12},col({flex:1},t(15,a,{fontWeight:600}),t(13,b,{color:C.soft})),d({width:46,height:26,borderRadius:13,backgroundColor:on?C.pearl:C.muted,...(on?{backgroundImage:LINE}:{}),padding:3,justifyContent:on?"flex-end":"flex-start"},d({width:20,height:20,borderRadius:10,backgroundColor:on?"#161921":C.soft})));
await go("save",async()=>[bar("Save your set"),pad(18,d({justifyContent:"center"},await two(SEA,WATER,61)),
 col({gap:7},t(14,"Name",{fontWeight:600}),d({height:46,alignItems:"center",padding:"0 13px",borderRadius:2,border:`1px solid ${C.input}`,backgroundColor:C.bg},T(17,"Deep Sea"))),
 col({gap:9},T(16,"Who can use it"),radio("EyeOff","Only you","It stays in your Looks.",false),radio("Users","Everyone","Other players can find it and play with it.",true)),
 sw("Use it in all my games","Normal chess too. Others see their own set.",true),
 t(13,"Your pictures get a quick automatic check before others see them. The House rules apply.",{color:C.soft})),
 d({position:"absolute",left:12,right:12,bottom:14},btn("Save and share",null,"main",{flex:1,height:52,fontSize:16}))]);

// 11 another player's view
await go("shared",async()=>{const s=45,b=await Promise.all([..."RNBQKBNR"].map(p=>P(SEA[p],"black",s*.92,WATER))),f=await Promise.all([..."RNBQKBNR"].map(p=>P(SEA[p],"white",s*.92,WATER))),bp=await P(SEA.P,"black",s*.92,WATER),wp=await P(SEA.P,"white",s*.92,WATER),e=()=>Array(8).fill(null);const r4=e(),r5=e(),r2=Array(8).fill(wp),r7=Array(8).fill(bp),r3=e();r4[4]=wp;r2[4]=null;r5[4]=bp;r7[4]=null;r3[5]=f[6];f[6]=null;
 return [bar("Deep Sea",icon("Share2",20)),pad(13,d({justifyContent:"center"},await board([b,r7,e(),r5,r4,r3,r2,f],s)),
 d({alignItems:"center",gap:11},d({width:40,height:40,borderRadius:20,backgroundColor:C.tile,alignItems:"center",justifyContent:"center"},piece(await P(K+"animals/raven","white",33))),col({flex:1},t(15,"by Quiet Otter",{fontWeight:600}),t(13,"Used by 38 players",{color:C.soft})),d({alignItems:"center",gap:6,height:40,padding:"0 13px",border:`1px solid ${C.input}`,borderRadius:2},icon("Heart",16),t(14,"21",{fontWeight:600}))),
 btn("Use this set",null,"main",{height:52,fontSize:16}),
 t(13,"It changes your own screen in every game. You can switch back in Looks.",{color:C.soft}),
 d({gap:8},btn("Play chess with it","Play","glass",{flex:1}),btn("Report","Flag","plain",{width:112})),
 col({gap:8},T(16,"More sets from players"),d({gap:10},await setTile("Violet Marble",M,{hue:275,amount:.75,outline:.2,line:"#f0e8ff"},"night"),await setTile("Old Gold",M,{hue:42,amount:.9},"walnut")))),tabs("Discover")]});

// 12 out of credits
await go("empty",async()=>[bar("Make with AI",credits(0)),pad(18,
 card({flexDirection:"column",padding:16,gap:14},T(19,"That's all ten for this week"),t(15,"You get 10 more on Monday. Your idea is saved here, so nothing is lost.",{color:C.soft}),meter(0)),
 col({gap:7},t(14,"Saved for Monday",{fontWeight:600}),d({alignItems:"center",gap:12,padding:12,borderRadius:2,border:`1px solid ${C.input}`,backgroundColor:C.bg},icon("Clock",20,C.soft),t(15,"A turtle in armor, for the pawn",{flex:1}))),
 col({gap:9},T(16,"Still free, any time"),row("images","Pick from the gallery","154 looks"),row("image-plus","Use your own picture","A photo or a drawing"),row("Palette","Change colors, outline and glow","On one piece or the whole set")),
 d({alignItems:"center",justifyContent:"center",gap:4,height:44},t(14,"Other ways to get credits",{color:C.pearl,fontWeight:600}),icon("ChevronRight",16,C.pearl))),
 d({position:"absolute",left:12,right:12,bottom:14},btn("Back to your set",null,"main",{flex:1,height:52,fontSize:16}))]);
