# Castle Siege: "At the gates". D minor, 63 a minute. An army waits in the dark: far drums, a low horn call, and inside the walls a lament for the cellos.
from engine import *
M=B+"Membranophones/Struck Membranophones/";G=A+"VSCO 1 Percussion/drums/other/ethnic/giant/"
c=Clock([(0,62),(16,64),(80,64),(112,66),(152,66),(176,60),(216,58)],220);BARS=54;s=Score(c,BARS*4,tail=5,seed=11,lead=.6);R=s.rng
horn=Inst("horn","_v[23]_");hsoft=Inst("horn","_v[12]_");hm=Inst("hornm","_v1_");tbn=Inst("tbn","_v[12]_");tuba=Inst("tuba","_v[12]_")
vc=Inst("vc","_v3_");vcp=Inst("vc","_v1_");vcs=Inst("vcsp","_v1_");va=Inst("va","_v2_");vap=Inst("va","_v1_");cb=Inst("cb","_v3_");cbp=Inst("cb","_v1_");tr=Inst("vctr","_v1_");bell=Inst("tbell","_(p|pp)_")
big=[G+f"mallet/EthnicLargeMallet_hit_{q}.wav" for q in("mf_1","f_1")];bigs=G+"mallet/EthnicLargeMallet_hit_pp_1.wav";skin=[G+f"hand/EthnicLargeHand_hit_{q}.wav" for q in("mp_1","mp_2","mp_3","p_1")]
bass=[M+f"Bass Drum 1/BDrumNew_hit_v3_rr{i}_Sum.wav" for i in(1,2)];toms=[M+f"Tom {t}/Mallet/Tom{l}_HitM_v{v}_rr{r}_Mid.wav" for t,l in((2,"L"),(1,"H")) for v in(2,3) for r in(1,2)]
fr=[M+f"Frame Drum/HDrumL_HitMuted_v{v}_rr{r}_Sum.wav" for v in(2,3) for r in(1,2)];fro=[M+f"Frame Drum/HDrumL_Hit_v2_rr{r}_Sum.wav" for r in(1,2)]
roll=M+"Bass Drum 2/bassdrum_roll_pp.wav";cym=S+"Suspended Cymbal 1/susCymb1_cresc_4s.wav";gong=S+"Gong 1/gong_p.wav"
def drums(bar,n,v,busy=.5): # the tread of the army: always the same step, never quite the same bar
    for i in range(n):
        b=(bar+i)*4;w=1.17*v*(1+.10*np.sin(i/n*np.pi));k=dict(bus="far",stem="drums")
        s.hit(big[i%2] if w>.42 else bigs,b,w*1.12,-.12,bright=5200,**k);s.hit(bass[i%2],b,w*.7,.05,**k);s.hit(toms[i%2],b,w*.62,-.05,**k)
        s.hit(R.choice(skin),b+1.5,w*.86,-.25,**k);s.hit(big[(i+1)%2] if w>.5 else bigs,b+2,w*.84,.12,speed=1.06,bright=4600,**k);s.hit(toms[4+i%2],b+2,w*.46,.2,**k)
        if i%2:s.hit(R.choice(skin),b+3.5,w*.92,.25,**k)
        if R.random()<busy:
            for q in R.choice([.5,1,2.5,2.75,3,3.25],size=int(1+busy*3),replace=False):s.hit(R.choice(fr),b+q,w*R.uniform(.55,.80),R.uniform(-.5,.5),**k)
        if i%4==3 and busy>.3: # a turn before the next four
            for q,t in((2.67,0),(3,1),(3.33,4),(3.67,2)):s.hit(toms[t],b+q,w*(.62+.12*(q-2.67)),(-.4,.4)[t>3],**k)
def ch(bar,beats,notes,vel,insts,bus="mid",**k):
    for n,(ins,p) in zip(notes.split("+"),insts):s.note(ins,n,bar*4,beats,vel,p,bus,rel=1.1,**k)
def low(bar,seq,v):s.line(cb,seq,bar*4,v,arc=(1,1,1),pan=.25,bus="mid",rel=.7,stem="bass")
# the theme, eight bars
T1="D3:1.5 A3:.5 A3:2 G3:1 F3:1 E3:2 F3:1.5 C4:.5 C4:1 Bb3:1 A3:3.5 r:.5";T2="D3:1.5 A3:.5 D4:2 C4:1 Bb3:1 G3:2 A3:1.5 G3:.5 F3:1 E3:1 D3:3.5 r:.5"
ROOT="D2:4 C2:4 F2:4 A1:4 D2:4 Eb2:4 A1:4 D2:4"
SOFT=[("D3+A3+F4"),("E3+G3+E4"),("F3+C4+F4"),("E3+A3+E4"),("F3+A3+F4"),("G3+Bb3+Eb4"),("E3+A3+D4"),("D3+A3+D4")]
STR=[(vcp,-.35),(vap,.3),(vap,.05)]
# 0-3 the dark before
for i in(0,2):s.note(cbp,"D2",i*4,8.4,.42,.2,"mid",rel=1.6,shape=.4,stem="bass");s.note(vcp,"A2",i*4+2,6.4,.34,-.3,"mid",rel=1.6,shape=.5)
s.hit(roll,2,.34,0,"far",maxs=9);s.hit(bigs,0,.42,0,'far',stem='drums');drums(1,3,.46,.0);s.line(hsoft,"D3:1.5 A3:2.2",10,.40,pan=-.35,bus="far",rel=.8,stem="mel")
# 4-11 the call: one horn, far off
s.line(horn,T1+" "+T2,16,.50,pan=-.3,bus="far",rel=.5,stem="mel");low(4,ROOT,.40);drums(4,8,.42,.15)
for i,h in enumerate(SOFT):ch(4+i,4.2,h,.30+.02*(i==5),STR,shape=.3)
# 12-19 closer: horns together, trombones under them, bows ticking like a march
s.line(horn,T1+" "+T2,48,.58,pan=-.28,bus="mid",rel=.45,players=2,stem="mel");low(12,ROOT,.48);drums(12,8,.50,.45)
TB=["D3+F3","C3+E3","C3+F3","C3+E3","D3+F3","Bb2+Eb3","A2+D3","A2+D3"]
for i,h in enumerate(TB):ch(12+i,3.9,h,.38,[(tbn,.3),(tbn,.42)],"far",shape=.35);ch(12+i,4.2,SOFT[i],.31,STR,shape=.25)
for i,(a,b_) in enumerate([("D3","A3"),("C3","G3"),("F3","C4"),("A2","E3"),("D3","A3"),("Eb3","Bb3"),("A2","E3"),("D3","A3")]):
    for q in range(8):s.note(vcs,a if q%4!=2 else b_,(12+i)*4+q/2,.5,(.52 if q%4==0 else .40)+.01*i,-.4,"mid",hold=False,stem="ost")
s.hit(cym,80,.30,.3,"far",align=.93)
# 20-27 inside the walls: the drums stop, the cellos sing
B1="D4:2 F4:1 Eb4:1 C4:3 A3:1 Bb3:2 D4:1 C4:1 A3:3.5 r:.5";B2="G3:1 Bb3:1 Eb4:2 D4:2 C4:1 Bb3:1 Bb3:1 A3:1 G3:1 Bb3:1 A3:3.6 r:.4"
s.line(vc,B1+" "+B2,80,.56,pan=-.25,rel=.35,stem="mel",attack=.05);low(20,"Bb1:4 A1:4 G1:4 D2:4 Eb2:4 D2:4 E2:4 A1:4",.42)
for i,h in enumerate(["F3+Bb3+D4","F3+A3+C4","D3+G3+Bb3","F3+A3+D4","G3+Bb3+Eb4","F3+Bb3+D4","G3+Bb3+D4","E3+A3+C#4"]):ch(20+i,4.3,h,.34,[(vap,.35),(vap,.1),(vap,.25)],shape=.35)
s.hit(bigs,80,.42,0,"far",stem="drums")
for i in(1,3,5,7):s.hit(R.choice(skin),(20+i)*4+2,.26,.2,"far",stem="drums")
# 28-31 the drums answer from outside, with a low growl of tuba
drums(28,4,.56,.75);s.line(tuba,"D2:3.6 r:.4 D2:2 Eb2:1.7 r:.3 D2:3.6 r:.4 A1:3.6 r:.4",112,.42,pan=.35,bus="far",rel=.4,stem="bass");low(28,"D2:4 D2:2 Eb2:2 D2:4 A1:4",.44)
for i in(0,2):s.note(tr,"D3",(28+i)*4,7.6,.30+.05*i,-.3,"far",rel=.7,shape=.45);s.note(tr,("A3","E3")[i//2],(28+i)*4,7.6,.26+.05*i,.2,"far",rel=.7,shape=.45)
s.hit(cym,128,.36,-.3,"far",align=.93)
# 32-39 at the gates: the whole camp, still held back
s.line(horn,T1+" "+T2,128,.68,pan=-.25,bus="mid",rel=.4,players=3,stem="mel");s.line(tbn,"D3:3.8 C3:3.8".replace("3.8","4")+" F3:4 C3:4 D3:4 Eb3:4 C3:2 A2:2 D3:3.7",128,.46,pan=.35,bus="mid",rel=.4,players=2);low(32,ROOT,.56)
s.line(tuba,"D2:4 C2:4 F2:4 A1:4 D2:4 Eb2:4 A1:4 D2:3.7",128,.42,pan=.15,bus="far",rel=.4,stem="bass");drums(32,8,.60,.6)
CT="A4:4 G4:4 A4:2 F4:2 E4:4 F4:2 A4:2 G4:4 E4:2 C#4:2 D4:3.7" # violas above, slow
s.line(va,CT,128,.44,pan=.3,rel=.7,players=2,stem="ctr")
for i,h in enumerate(SOFT[:6]+["E3+A3+E4"]+SOFT[7:]):ch(32+i,4.2,h,.34,STR,shape=.2)
for i,(a,b_) in enumerate([("D3","A3"),("C3","G3"),("F3","C4"),("A2","E3"),("D3","A3"),("Eb3","Bb3"),("A2","E3"),("D3","A3")]):
    for q in range(8):s.note(vcs,a if q%4!=2 else b_,(32+i)*4+q/2,.5,(.60 if q%4==0 else .47),-.4,"mid",hold=False,stem="ost")
s.hit(gong,160,.36,.2,"far")
# 40-47 night on the wall: a bell, a muted horn that nobody answers
for i,h in enumerate(["D3+A3+E4","D3+A3+F4","D3+Bb3+F4","E3+G3+C4","D3+A3+F4","D3+G3+Bb3","F3+A3+D4","D3+A3+E4"]):ch(40+i,4.4,h,.33,STR,shape=.4)
s.note(cbp,"D2",160,16.4,.38,.2,"mid",rel=1.5,shape=.3,stem="bass");s.note(cbp,"D2",176,16.4,.36,.2,"mid",rel=2,shape=.3,stem="bass")
for b_,n in((160,"D4"),(168,"D4"),(176,"D4"),(184,"D4")):s.note(bell,n,b_+1,4,.34,.45,"far",hold=False,bright=2600)
s.line(hm,"A3:1.5 D4:.5 D4:2.6",162,.50,pan=-.4,bus="far",rel=.6,stem="mel");s.line(hm,"A3:1.5 C4:.5 Bb3:2.8",170,.48,pan=-.4,bus="far",rel=.6,stem="mel");s.line(hm,"D4:1.5 F4:.5 E4:1 D4:1.8",178,.48,pan=-.4,bus="far",rel=.6,stem="mel")
s.line(vc,"D3:1.5 A3:.5 A3:2 G3:1 F3:1 E3:3",185,.46,pan=-.2,rel=.6,stem="mel")
# 48-53 they march on, further away
drums(47,5,.38,.0);s.note(cbp,"D2",192,17,.40,.2,"mid",rel=3,shape=.4,stem="bass");s.note(vcp,"A2",192,15,.33,-.3,"mid",rel=3,shape=.4);s.note(vap,"D3",194,12,.30,.3,"mid",rel=3,shape=.4)
s.line(hsoft,"D3:1.5 A3:4",196,.36,pan=-.4,bus="far",rel=1.4,stem="mel");s.hit(bigs,208,.30,0,"far",stem="drums");s.hit(bigs,212,.2,0,"far",stem="drums")
if __name__=="__main__":
    x=s.mix(3.1,.85,wet=dict(near=.18,mid=.34,far=.62));master(x,"out/castle-siege",squeeze=2.6,thr=-5,eq=[(25,-24),(36,-10),(60,-5),(110,-3),(200,0),(400,1.5),(1200,2),(3000,1.5),(8000,0)]);s.save("out/castle-stems.npz")
