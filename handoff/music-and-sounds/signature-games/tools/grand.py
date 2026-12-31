# Grand Menagerie: "The whole forest wakes". Menagerie's tune in F minor for the full orchestra. It opens small, so there is somewhere to grow.
from engine import *
from beasts import *
import glob
BARS=60;c=Clock([(0,80),(20,86),(100,90),(200,90),(212,84),(250,92),(272,86),(292,70),(310,62)],320);s=Score(c,BARS*5,tail=6.5,seed=32,lead=.6);R=s.rng;K=5
harp=Inst("harp","_mf");fl=Inst("fl");cl=Inst("cl","_v[12]_");ob=Inst("ob","_v1_");bsn=Inst("bsn","_v1_");horn=Inst("horn","_v[23]_");hs=Inst("horn","_v[12]_");tbn=Inst("tbn","_v[12]_");tuba=Inst("tuba","_v[12]_")
vc=Inst("vc","_v3_");vcp=Inst("vc","_v1_");va=Inst("va","_v2_");vap=Inst("va","_v1_");vn=Inst("vn","_v2");vnp=Inst("vn","_v1");cb=Inst("cb","_v3_");cbp=Inst("cb","_v1_");vcs=Inst("vcsp","_v1_");vas=Inst("vasp","_v1_");vns=Inst("vnsp","_v1_");glock=Inst("glock","_soft_");kal=Inst("kenya");vtr=Inst("vatr","_v1_")
M=B+"Membranophones/Struck Membranophones/";bass=[M+f"Bass Drum 1/BDrumNew_hit_v3_rr{i}_Sum.wav" for i in(1,2)];toms=[M+f"Tom {t}/Mallet/Tom{l}_HitM_v2_rr{r}_Mid.wav" for t,l in((2,"L"),(1,"H")) for r in(1,2)];c4=S+"Suspended Cymbal 1/susCymb1_cresc_4s.wav";c2=S+"Suspended Cymbal 1/susCymb1_cresc_2s.wav";crash=S+"Clash Cymbals 1/cymbal_crash1_mp1.wav";tree=sorted(glob.glob(S+"Mark Trees/Legacy/*slow*"))
U=lambda q,n=0:up(q,K+n);H=lambda C:[up(h+":1",K)[:-2] for h in C];FA,FB=H(CA),H(CB);T=A1+" "+A2;Q=B1+" "+B2
STR=[(vcp,-.3),(vap,.3),(vnp,-.05)]
def lowm(h):m=midi(h.split("+")[0]);return m-12 if m>=48 else m
def bed(bar,C,v,insts=STR,low=cbp):
    for i,h in enumerate(C):voices(s,(bar+i)*5,5.2,"+".join(h.split("+")[1:]),v,insts,rel=1.1,shape=.3);s.note(low,lowm(h),(bar+i)*5,5.1,v*1.2,.15,"mid",rel=.8,shape=.25,stem="bass")
def web(bar,C,v,o=0):
    for i,h in enumerate(C):
        N=[midi(n) for n in h.split("+")];N[0]=lowm(h)+12
        for q,j in((0,0),(1,2),(1.5,3),(2,1),(3,0),(3.5,2),(4,3)):s.note(harp,N[j]+(o if q else 0),(bar+i)*5+q,2,v*(1 if q==0 else .7),-.35,"mid",hold=False,ring=3,stem="web")
def drive(bar,C,v,hi=False): # bows on the string, three and two
    for i,h in enumerate(C):
        N=[midi(n) for n in h.split("+")]
        for q in range(10):
            a=q in(0,6);s.note(vcs,lowm(h)+12 if q%2==0 else N[1],(bar+i)*5+q/2,.5,v*(1.25 if a else .85),-.4,"mid",hold=False,stem="ost");s.note(vas,N[2] if q%3 else N[3],(bar+i)*5+q/2,.5,v*(1 if a else .7),.35,"mid",hold=False,stem="ost")
            if hi:s.note(vns,N[3]+(12 if q%4==2 else 0),(bar+i)*5+q/2,.5,v*(.9 if a else .6),-.15,"mid",hold=False,stem="ost")
def pulse(bar,C,v,n=5):
    v*=1.35
    for i,h in enumerate(C):
        b=(bar+i)*5;m=lowm(h);m=m if m>=38 else m+12;timp(s,m,b,v,i);s.hit(bass[i%2],b,v*.9,0,"far",stem="drums");timp(s,m,b+3,v*.72,i+1)
        if n>5 and i%2:timp(s,m,b+4,v*.5,i);timp(s,m,b+4.5,v*.58,i+1)
        if n>5:s.hit(toms[i%2],b,v*.7,-.2,"far",stem="drums");s.hit(toms[2+i%2],b+3,v*.6,.25,"far",stem="drums")
# 0-3 one harp, one horn far off
web(0,[FA[0],FA[0],FA[2],FA[7]],.42);s.note(cbp,"F2",0,10.4,.34,.15,"mid",rel=1.4,stem="bass");s.note(hs,"C4",5,4.6,.34,-.4,"far",rel=1);s.line(hs,"C4:2 Ab3:1 G3:2",15,.36,pan=-.4,bus="far",rel=.6)
# 4-11 flute and clarinet; the strings breathe in
s.line(fl,U(T),20,.48,pan=-.2,rel=.3,stem="mel");s.line(cl,U(T,-12),20,.36,pan=.15,rel=.3,stem="mel");web(4,FA,.36);bed(4,FA,.28)
for i in range(4,8):s.note(bsn,lowm(FA[i])+12,(4+i)*5,4.8,.28,.35,"far",rel=.5)
# 12-19 horns take it, bows start moving
s.line(horn,U(T,-12),60,.60,pan=-.25,rel=.4,players=2,stem="mel");drive(12,FA,.33);bed(12,FA,.33);pulse(12,FA,.32);web(12,FA,.32,12);s.line(vn,"r:15 "+"C#5:3 Bb4:2 Ab5:5 Eb5:5 F5:5 C#5:4.6 r:.4",60,.32,pan=-.3,bus="far",rel=.8);s.hit(c4,100,.34,.3,"far",align=.93)
# 20-27 second tune, whole string section, trombones under it
s.line(vn,U(Q,-0),100,.55,pan=-.35,rel=.35,stem="mel",attack=.05,players=2);s.line(va,U(Q,-12),100,.44,pan=.25,rel=.35,stem="mel",attack=.05);bed(20,FB,.38,[(vcp,-.2),(tbn,.35),(vap,.3)],cb);pulse(20,FB,.40,6);drive(20,FB,.30)
s.line(horn,"E3:5 Eb3:5 E3:5 E3:5 F3:5 F3:5 F3:5 G3:4.6 r:.4",100,.42,pan=-.2,bus="far",rel=.6)
for i,h in enumerate(FB):
    if i%2==0:s.note(glock,midi(h.split("+")[3])+24,(20+i)*5,3,.24,.4,"mid",hold=False)
# 28-33 everyone stops but the small ones
SM=["F3+C4+F4+Ab4","F3+B3+F4+Ab4","Db3+B3+F4+Ab4","C3+Bb3+E4+G4","F3+C4+F4+Ab4","C3+Bb3+Db4+E4"]
s.line(bsn,U("C3:.5 Eb3:.5 G3:1 F#3:.5 r:2.5 r:5 Ab2:.5 C3:.5 Eb3:1 D3:.5 r:2.5 r:5 C3:.5 Eb3:.5 G3:1 Ab3:1 G3:.5 r:1.5 F3:1 D3:1 B2:2 r:1"),140,.50,pan=.35,rel=.15,stem="mel");s.line(ob,U("r:5 C4:.5 Eb4:.5 F#4:1 A4:.5 r:2.5 r:5 B3:.5 D4:.5 F4:1 Ab4:.5 r:2.5 r:10"),140,.38,pan=-.4,rel=.15,stem="mel")
web(28,SM,.36);[s.note(kal,midi(h.split("+")[j]),(28+i)*5+q,1,.30,.5,"mid",hold=False) for i,h in enumerate(SM) for q,j in((.5,2),(1.5,3),(2.5,1),(4.5,2))];bed(28,SM,.24,[(vtr,.3),(vap,-.3),(vnp,.1)]);s.hit(tree[0],158,.2,.4,"far",bright=6000);s.hit(c4,170,.40,-.3,"far",align=.93)
# 34-41 the whole forest
s.line(horn,U(T,-12),170,.70,pan=-.25,rel=.4,players=3,stem="mel");s.line(vn,U(T),170,.54,pan=-.35,rel=.35,players=2,stem="mel",attack=.04);s.line(tbn,"C3:5 C3:5 Eb3:5 Db3:5 C3:5 Eb3:5 Db3:5 E3:4.6 r:.4",170,.44,pan=.4,bus="far",rel=.5,players=2)
bed(34,FA,.40,STR,cb);drive(34,FA,.40,True);pulse(34,FA,.50,6)
for i,h in enumerate(FA):s.note(tuba,lowm(h),(34+i)*5,4.6,.40,.2,"far",rel=.5,stem="bass")
s.hit(crash,170,.28,.2,"far");s.hit(c2,190,.26,.3,"far",align=.93)
# 42-49 the second tune, low: cellos and horn, wide and warm
s.line(vc,U(Q,-12),210,.58,pan=-.28,rel=.4,players=2,stem="mel",attack=.05);s.line(hs,U(Q,-12),210,.34,pan=-.1,bus="far",rel=.5);bed(42,FB,.36,[(vap,.35),(vnp,-.1),(vap,.15)]);web(42,FB,.36,12);[timp(s,lowm(h) if lowm(h)>=38 else lowm(h)+12,(42+i)*5,.32,i) for i,h in enumerate(FB)]
s.line(fl,"r:15 E5:2 B4:2 r:1 r:15 C5:2 Bb4:2 r:1",210,.34,pan=.4,bus="far",rel=.5);s.hit(c4,250,.36,.3,"far",align=.93)
# 50-54 once more, and it lets go
s.line(horn,U(A1,-12),250,.66,pan=-.25,rel=.4,players=3,stem="mel");s.line(vn,U(A1),250,.50,pan=-.35,rel=.4,players=2,stem="mel",attack=.04);bed(50,FA[:4],.38,STR,cb);drive(50,FA[:4],.36,True);pulse(50,FA[:4],.44,6)
# 54-59 night again
s.line(fl,U("G4:2 Eb4:1 F4:1 G4:1 G4:4.6 r:.4"),275,.40,pan=-.2,bus="far",rel=.8,stem="mel");web(54,[FA[0],FA[2],FA[0],FA[0]],.36);bed(54,[FA[0],FA[2]],.26);s.note(cbp,"F2",280,16,.30,.15,"mid",rel=2.5,shape=.35,stem="bass");voices(s,280,15,"C4+F4+Ab4",.24,STR,rel=2.5,shape=.35);s.line(hs,"C4:2 Ab3:1 F3:4",287,.32,pan=-.4,bus="far",rel=1.2);s.note(harp,"F3",295,4,.32,-.3,"mid",hold=False)
if __name__=="__main__":
    x=s.mix(3.2,.9,wet=dict(near=.18,mid=.34,far=.6));master(x,"out/grand",squeeze=2.8,thr=-5,eq=[(25,-24),(36,-10),(60,-5),(110,-3),(200,-.5),(500,1),(1500,1.5),(4000,1),(9000,0)]);s.save("out/grand-stems.npz")
