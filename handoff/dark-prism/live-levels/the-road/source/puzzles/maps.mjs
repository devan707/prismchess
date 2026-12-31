const S=["...t...","..A.W..","T.....T"],SL=[".t.....","A.W....","T.....T"];
const f5=["T..u..T","T.....T","T.TT.TT","g.TT.TT","ggTT..T","TbTTTbT",":::::..","TT.TTbT",".......",...S];
const g1=e=>["T..u..T","T::...T","T:TbT.T",`T:T${e}T.T`,`T:T${e}T.T`,`TbT${e}TbT`,".......",".......",...SL];
const B=["...t...","..A.W..",".......",".......","h.....h",".h...h."];
const J=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::bb.T","T::TT.T",".......","...t...","..A.W.."];
const L=["T..u..T","TggTTTT","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::bb.T","T::TT.T",".......","...t...","..A.W.."];
const K=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::~TTT","T::T.TT",".......","...t...","..A.W..",".......",".h...h."];
const K2=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::~TTT","T::T.TT","...T...","...t...","..A.W..",".......",".h...h."];
const N=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::TTTT","T..~TTT","T..T.TT",".....T.","...t...","..A.W..",".......",".h...h."];
const P=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::TTTT","T::~TTT","T..T.TT","T..T.TT","....t..","....A.W",".......",".h...h."];
const Qm=["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::~TTT","T..T.TT","T..T.T.","....t..","...A.W.",".......",".h...h."];
const U=[...Qm.slice(0,8),"...t...","..A.W.."],U1=[...Qm.slice(0,4),"T::TTTT","T::~TTT","T::T.TT","T..T.T.","...t...","..A.W.."];
const V=["T..u..T","TTgTTTT","TgggTTT","TTgTTTT","TT:TTTT","TT:~TTT","TT:T.TT","TT.T.T.","...t...","..A.W..",".......",".h...h."];
const V2=["T..u..T","T.gTTTT","TgggTTT","TTgTTTT","TT:TTTT","TT:bb.T","TT:TT.T",".......","...t...","..A.W..",".......",".h...h."];
const X=["T..u..T","T.gTTTT","TgggTTT","TT:TTTT","TT:TTTT","TT:~TTT","TT:T.TT","TT.T.T.","...t...","..W.A..",".......",".h...h."];
const XB=X.slice(0,10),_=".......";
const hN=[_,"..h....",_,"....h.."];
const C1=["T.u~TTT","Tgg~TTT","Tgg~TTT","TT:~TTT","TT:~TTT","TT:~TTT","TT:~..T","...~T.T","...~T..","...w...","~w~~...","...t...","..W.A..",_,_,...hN];
const C2=["T.u~TTT","Tgg~TTT","Tgg~TTT","TT:~TTT","TT:~TTT","TT:~TTT","TT:~..T","...~T.T","...~T..","...w...","~w~w~~~","...t...","..W.A..",_,_,...hN];
const CB=C1.slice(0,13);
const EB=[...CB.slice(0,7),"TT.~T.T",...CB.slice(8)];
const FB=["T.u~TTT","Tgg~TTT","Tgg~TTT","TT:~TTT","TT:~TTT","TT:~TTT","TT:~..T","TT.~T.T","...~T..","...w...","~w~~~w~","..WtA.."];
const KB=[...EB.slice(0,11),"..WtA.."];
const LB=[...EB.slice(0,10),"~~w~...","..WtA.."];
const NB=[...EB.slice(0,10),"~w~~...",".WtA..."];
const JB=["Tgu~TTT","Tgg~TTT","Tg:~TTT","TT:~TTT","TT:~TTT","TT:~TTT","TT.~..T","TT.~T.T","...w...","...~...","~w~~~~~",".WtA..."];
const QB=JB.map((l,i)=>i===10?"~w~~~w~":l);
const RB=(a,b)=>JB.map((l,i)=>i===8?a:i===9?b:l),RS=[_,_,_,"..h.h..",_,"....h.."];
const SB=[...JB.slice(0,8),"...w...","...~~~~",".WtA..."];const SC=[...JB.slice(0,8),"...w...","...~~~~","..Wt...",".A....."];
const LS=["...t...","..A.W..","T.....T"],LX=["T..u..T","T.....T","TT:::TT","TT:::TT","TTbbbTT","T:::::T",".......",...LS],LY=["T..u..T","T.h.h.T","TT:::TT","TT:::TT","TTbbbTT","T:::::T",".......",...LS],LZ=["T..u..T","T.h.h.T","TT:::TT","TTbbbTT","T:::::T",".......",...LS],LW=["T..u..T","T..h..T","TT:::TT","TT:h:TT","TTbbbTT","T:::::T",".......",...LS];
const OA=["T~.u..T","T~....T",".~....T",".~W...T","hw....T","h~.....",".~.....","h~..t..","h~...A.","T~....."],OB=["T..u..T","T.....T",".......",".......",".......","...t...","..A.W..",".......","~~~w~~~",".......","..h.h..",".h.h.h."],OD=["T..u..T","T.h.h.T","TT:::TT","TT:::TT","TTbbbTT","T:::::T","T:::::T",".......","...t...","..A.W..","T.....T"];
const OF=["T..u..T","T.h.h.T","TT:::TT","TTbbbTT","T:::::T","T:::::T","T:::::T",".......","...t...","..A.W..","T.....T"];
export const MAPS={CF:{map:OF},CA:{map:OA},CB:{map:OB},CD:{map:OD},LA:{map:LX},LB:{map:LY},LC:{map:LZ},LD:{map:LW},S1:{map:[...SB,_,_,"..h....",_,"....h.."]},S2:{map:[...SB,_,_,_,"..h....",_,"....h.."]},S3:{map:[...SB,_,"..h....",_,_,"....h.."]},S4:{map:[...SB,_,_,_,"..h....",_,_,"..h..h."]},R1:{map:[...RB("h..w...","h..~..."),...RS]},R2:{map:[...RB("..hw...","h..~..."),...RS]},R3:{map:[...RB("h..w...","...~..."),...RS]},R4:{map:[...RB("...w.h.","h..~..."),...RS]},QQ2:{map:[...QB,_,_,_,"..h....",_,"....h.."]},QQ1:{map:[...QB,_,_,_,_,"..h....",_,"....h.."]},J4:{map:[...JB,_,_,"..h....",_,"....h..",_,_]},J5:{map:[...JB,_,_,"..h.h..",_,_,_]},J6:{map:[...JB,_,"....h..",_,"..h....",_,_]},J1:{map:[...JB,_,_,_,_,"..h....",_,"....h.."]},J2:{map:[...JB,_,_,_,"..h....",_,"....h.."]},J3:{map:[...JB,_,_,_,"..h.h..",_,_]},P3:{map:[...NB,_,_,_,_,"..h....",_,_,"....h..",_,_,"..h...."]},P4:{map:[...NB,_,_,_,_,"..h....",_,"....h..",_,"..h....",_,"....h.."]},P5:{map:[...NB,_,_,_,_,".h.h...",_,_,_,".h.h..."]},N3x:{map:[...NB,_,_,_,_,"..h....",_,"..h.h.."]},N4x:{map:[...NB,_,_,_,_,".h.h...",_,".h.h..."]},N5x:{map:[...NB,_,_,_,_,".h.h...",_,".h.h.h."]},N2x:{map:[...NB,_,_,_,_,"..h....",_,"....h.."]},M3:{map:[...LB,_,_,_,_,"..h....",_,"..h.h.."]},M4:{map:[...LB,_,_,_,_,".h.h...",_,".h.h..."]},M6:{map:[...LB,_,_,_,_,".h.h...",_,".h.h.h.",".h....."]},K2h:{map:[...KB,_,_,_,_,"..h....",_,"....h.."]},K3:{map:[...KB,_,_,_,_,"..h....",_,"..h.h.."]},K4:{map:[...KB,_,_,_,_,".h.h...",_,".h.h..."]},K5:{map:[...KB,_,_,_,_,".h.h...",_,".h.h.h."]},G2:{map:[...FB,_,_,_,_,_,_,"..h....",_,"....h.."]},G3:{map:[...FB,_,_,_,_,_,_,"..h....",_,"..h.h.."]},G4:{map:[...FB,_,_,_,_,_,"..h....",_,_,"....h.."]},F2:{map:[...FB,_,_,_,_,"..h....",_,"....h.."]},F3:{map:[...FB,_,_,_,_,"..h....",_,"..h.h.."]},F4:{map:[...FB,_,_,_,_,".h.h...",_,".h.h..."]},E1:{map:[...EB,_,_,_,"..h....",_,"....h.."]},E2:{map:[...EB,_,_,_,"..h....",_,"..h.h.."]},E3:{map:[...EB,_,_,_,".h.h...",_,".h.h..."]},D1:{map:[...CB,_,_,_,"..h....",_,"..h.h.."]},D2:{map:[...CB,_,_,_,"..h....",_,".h.h.h."]},D3:{map:[...CB,_,_,_,"..h....",_,"..h.h..",_,".h.h..."]},D4:{map:[...CB,_,_,_,".h.h...",_,".h.h..."]},C1:{map:C1},C2:{map:C2},
 Z3:{map:[...XB,_,_,_,_,"..h....","....h.."]},Z4:{map:[...XB,_,_,_,_,"...h...",_,"...h..."]},Z5:{map:[...XB,_,_,_,_,".h.....",_,"....h.."]},Z6:{map:[...XB,_,_,_,_,"..h....",_,_,"....h.."]},
 Z1:{map:[...XB,_,_,_,_,"..h....",_,"....h..",_,"...h..."]},Z2:{map:[...XB,_,_,_,_,"..h....",_,"..h.h.."]},
 Y1:{map:[...XB,_,_,_,"..h....",_,"....h.."]},Y2:{map:[...XB,_,_,_,_,"..h....",_,"....h.."]},Y3:{map:[...XB,_,_,_,_,_,"..h.h.."]},Y4:{map:[...XB,_,_,"..h....",_,_,_,"....h.."]},
 X:{map:X},X1:{map:[...X.slice(0,-1),"...h..."]},X2:{map:[...X.slice(0,-1),".......",".h...h."]},
 V:{map:V},V2:{map:V2},
 U:{map:[...U,".......",".h...h."]},U1:{map:[...U1,".......",".h...h."]},U2:{map:[...U,".......",".......",".h...h."]},
 Rq:{map:[...Qm.slice(0,-1),".......","..h....",".....h."]},Rq2:{map:[...Qm.slice(0,-1),".......",".......","..h.h.."]},Rq3:{map:[...Qm.slice(0,-1),"..h....",".......",".......","....h.."]},
 Q:{map:Qm},Q1:{map:[...Qm.slice(0,-1),"...h..."]},
 P:{map:P},P1:{map:[...P.slice(0,-1),".....h."]},
 N:{map:N},N3:{map:[...N.slice(0,-1),".h.h.h."]},
 K:{map:K},K2:{map:K2},
 L2:{map:[...L,".......",".h...h."]},L3:{map:[...L,".......",".h.h.h."]},
 J0:{map:[...J,".......","......."]},J1:{map:[...J,".......","..h...."]},Jx2:{map:[...J,".......",".h...h."]},Jx3:{map:[...J,".......",".h.h.h."]},
 H12:{map:["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::bb.T","T::TT.T",".......",...B]},
 H13:{map:["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::bb.T","T::TT.T",".......",...B.slice(0,4),".h...h.","......."]},
 H6:{map:["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::bb.T","T::TT.T","T..TT.T",".......",...B]},
 H11:{map:["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::TTTT","T::bb.T","T..TT.T",".......",...B]},
 H4:{map:["T..u..T","TTggTTT","TTggTTT","TTggTTT","TT::TTT","TT::TTT","T.::b.T",".......",...B]},
 T8:{map:["T..u..T","TTgggTT","TTTbTTT","T.....T","T:::::T","T:::::T","b......",".......",...S]},
 T9:{map:["T..u..T","TTgggTT","TTgggTT","TTbbTTT","TT..TTT","TT::TTT","TT::TTT","T.::b.T",".......",...S]},
 T10:{map:["T..u..T","TTggTTT","TTggTTT","TTbbTTT","TT::TTT","TT::TTT","T.::b.T",".......",...S]},
 T4:{map:["T..u..T","TTggTTT","TTggTTT","TTggTTT","TT::TTT","TT::TTT","T.::b.T",".......",".......",...S]},
 T5:{map:["T..u..T","TTgggTT","TTgggTT","TTTbTTT","T.....T","T:::::T","T:::::b",".......",...S]},
 T6:{map:["T..u..T","TggTTTT","TggTTTT","TggTTTT","T::bb.T","T::TT.T","T..TT.T",".......",...S]},
 T7:{map:["T..u..T","TTgggTT","TTgggTT","T.....T","T:::::T","T:::::T","T:::::b",".......",...S]},
 T1:{map:["T..u..T","T.....T","TTgggTT","TT...TT","T:::::T","T:::::T","T:::::T","b......",".......",...S]},
 T2:{map:["T..u..T","T.....T","TT...TT","TTgggTT","TTTbTTT","T.....T","T:::::T","T:::::T","T:::::b",".......",...S]},
 T3:{map:["T..u..T","T.....T","TgggTTT","T::TTTT","T::TTTT","T::bb.T","T::TT.T","T..TT.T",".......",...S]},
 Fv:{map:f5}, F5h:{map:f5.map(l=>l.replaceAll('g','h'))},
 G1:{map:g1('g')}, G1h:{map:g1('h')},
 Kw:{map:["T..u..T","TT...TT","T..T..T","g.TTT.T","ggTTT.T","TbTTTbT",".......",".......",...S]},
 Kv:{map:["T..u..T","T.....T","T.TTT.T","gTTTT.T","ggTT..T","ggTT.TT","TbTTbTT",".......",".......",...SL]},
};
