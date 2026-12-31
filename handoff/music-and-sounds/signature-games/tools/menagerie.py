# Menagerie: "The forest at night". Harp and low flute in five, and things that answer from the dark.
from engine import *
from beasts import *
import glob
BARS=58;c=Clock([(0,82),(20,88),(150,88),(170,84),(190,88),(265,88),(290,74),(310,66)],310);s=Score(c,BARS*5,tail=6,seed=31,lead=.6);R=s.rng
harp=Inst("harp","_mf");fl=Inst("fl");cl=Inst("cl","_v[12]_");ob=Inst("ob","_v1_");bsn=Inst("bsn","_v1_");vc=Inst("vc","_v3_");vcp=Inst("vc","_v1_");vap=Inst("va","_v1_");vnp=Inst("vn","_v1");cb=Inst("cb","_v1_");vtr=Inst("vatr","_v1_");pz=Inst("vcpz","_v1_");vpz=Inst("vapz","_v1_");bow=Inst("vibow");vib=Inst("vib");kal=Inst("kenya");mar=Inst("mar","_(soft|med)_");glass=Inst("glass");cbz=Inst("cbpz","_v1_")
I_=S;slit=[I_+f"Slit Drum/LogDrum{h}_MedM_v{v}_rr1_Sum.wav" for h in("Lo","Hi") for v in(1,2)];tree=sorted(glob.glob(I_+"Mark Trees/Legacy/*slow*"));fr=[B+f"Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_v2_rr{r}_Sum.wav" for r in(1,2)]
STR=[(vcp,-.3),(vap,.3),(vap,.05)]
def web(bar,C,v,k=0): # the harp's pattern: three and two, turned a little each time round
    for i,h in enumerate(C):
        N=[midi(n) for n in h.split("+")];b=(bar+i)*5;P=((0,0),(1,2),(1.5,3),(2,1),(3,0),(3.5,2),(4,3)) if (i+k)%2==0 else ((0,0),(.5,1),(1,2),(2,3),(3,1),(4,2),(4.5,3))
        for q,j in P:s.note(harp,N[j]+(12 if q and k else 0),b+q,2,v*(1 if q==0 else .78 if q==3 else .64),-.3,"mid",hold=False,ring=3.2,stem="web")
def bed(bar,C,v,low=cb,insts=STR):
    for i,h in enumerate(C):
        b=(bar+i)*5;voices(s,b,5.2,"+".join(h.split("+")[1:]),v,insts,rel=1.3,shape=.35)
        if low:s.note(low,h.split("+")[0],b,5.1,v*1.1,.15,"mid",rel=1,shape=.3,stem="bass")
def eyes(bar,n,v=.34): # small wooden steps, now here, now there
    for i in range(n):
        if R.random()<.75:
            q=R.choice([1.5,2,2.5,3.5,4]);p=R.uniform(-.8,.8)
            for j in range(R.integers(1,4)):s.hit(slit[int(R.integers(0,4))],(bar+i)*5+q+j*.5,v*(1-.15*j),p,"far",stem="wood")
# 0-3
s.note(glass,"F#5",0,9,.15,.5,"far",rel=2,shape=.5);web(0,[CA[0],CA[0],"C3+G3+B3+Eb4","Ab2+G3+B3+Eb4"],.42);s.note(cb,"C2",0,15.3,.30,.15,"mid",rel=1.5,shape=.4,stem="bass");s.hit(tree[0],9,.20,.5,"far",bright=6000);eyes(1,3,.28)
# 4-11 low flute
s.line(fl,A1+" "+A2,20,.52,pan=-.18,rel=.3,stem="mel");web(4,CA,.38);bed(4,CA,.24)
# 12-19 clarinet, thumb piano joins
s.line(cl,A1+" "+A2,60,.52,pan=.2,rel=.25,stem="mel",attack=.03);web(12,CA,.36,1);bed(12,CA,.30)
for i,h in enumerate(CA):
    N=[midi(n) for n in h.split("+")]
    for q,j in((.5,3),(1.5,2),(2.5,3),(3.5,1),(4.5,2)):s.note(kal,N[j]+12,(12+i)*5+q,1,.34*R.uniform(.85,1.1),.5,"mid",hold=False,stem="wood")
s.line(fl,"r:14 F5:1 Eb5:.5 C5:.5 r:14 D5:1.5 B4:.5 r:7",60,.30,pan=-.6,bus="far",rel=.4)
# 20-27 deeper in: oboe over trembling violas
s.line(ob,B1,100,.44,pan=-.2,rel=.3,stem="mel");s.line(fl,B2,120,.48,pan=-.1,rel=.3,stem="mel");s.line(ob,up(B2,0),120,.26,pan=-.35,bus="far",rel=.3)
bed(20,CB,.31,cb,[(vcp,-.3),(vtr,.35),(vap,.05)]);web(20,CB,.36);eyes(20,8,.26)
for i in(0,4):s.hit(fr[0],(20+i)*5,.34,-.2,"far",stem="drums")
# 28-33 the animals talk: bassoon, plucked strings, marimba
CI=["C3+G3+C4+Eb4","C3+F#3+C4+Eb4","Ab2+F#3+C4+Eb4","G2+F3+B3+D4","C3+G3+C4+Eb4","G2+F3+Ab3+B3"]
s.line(bsn,"C3:.5 Eb3:.5 G3:1 F#3:.5 r:2.5 r:5 Ab2:.5 C3:.5 Eb3:1 D3:.5 r:2.5 r:5 C3:.5 Eb3:.5 G3:1 Ab3:1 G3:.5 r:1.5 F3:1 D3:1 B2:2 r:1",140,.50,pan=.35,rel=.15,stem="mel")
s.line(cl,"r:5 C4:.5 Eb4:.5 F#4:1 A4:.5 r:2.5 r:5 B3:.5 D4:.5 F4:1 Ab4:.5 r:2.5 r:10",140,.40,pan=-.45,rel=.15,stem="mel")
for i,h in enumerate(CI):
    N=[midi(n) for n in h.split("+")];b=(28+i)*5
    for q in(0,3):s.note(cbz,N[0]-(12 if N[0]>46 else 0),b+q,2,.42 if q==0 else .32,.1,"mid",hold=False,stem="bass")
    for q in(1,2,4):
        for j in(1,3):s.note(vpz,N[j],b+q,1,.28,(-.35,.35)[j>1],"mid",hold=False)
    for q,j in((.5,2),(1.5,3),(2.5,1),(3.5,3),(4.5,2)):s.note(mar,N[j],b+q,1,.30*R.uniform(.8,1.1),.45,"mid",hold=False,stem="wood")
    s.note(vap,N[2],b,5.2,.18,.2,"far",rel=1,shape=.4)
# 34-41 bowed metal and flute: the tune as a ghost of itself
s.line(bow,"G4:5 A4:5 C5:5 F4:5 G4:5 Bb4:5 Ab4:5 D5:5",170,.32,pan=.4,bus="far",rel=1.6);s.line(fl,A1+" "+A2,170,.46,pan=-.2,bus="far",rel=.4,stem="mel")
for b,n,d in[(b,n,d) for b,n,d in((170+sum(x for _,x in parse(A1+" "+A2)[:i]),n,d) for i,(n,d) in enumerate(parse(A1+" "+A2))) if n!="r" and d>=2]:s.note(vib,midi(n)+12,b,d,.30,.3,"mid",hold=False,ring=5)
web(34,CA,.34);bed(34,CA,.24);eyes(35,6,.24)
# 42-49 the cellos take the second tune: the warm place in the middle of the wood
s.line(vc,up(B1+" "+B2,-12),210,.56,pan=-.28,rel=.4,stem="mel",attack=.05);bed(42,CB,.32,cb,[(vap,.35),(vnp,-.1),(vap,.15)]);web(42,CB,.36,1)
s.line(cl,"r:15 B4:2 F#4:2 r:1 r:15 G4:2 F4:2 r:1",210,.32,pan=.4,bus="far",rel=.5);[s.hit(fr[i%2],(42+i)*5,.34,-.2,"far",stem="drums") for i in range(0,8,2)]
# 50-57 out again
s.line(fl,A1.rsplit(" ",3)[0]+" F4:4.6 r:.4",250,.44,pan=-.2,bus="mid",rel=.6,stem="mel");web(50,CA[:4]+[CA[0],CA[2],CA[0]],.34);bed(50,CA[:4],.24)
s.line(bsn,"C3:.5 Eb3:.5 G3:1 F#3:2",272,.34,pan=.5,bus="far",rel=.4);s.note(cb,"C2",270,17,.28,.15,"mid",rel=2.5,shape=.35,stem="bass");voices(s,270,16,"G3+C4+Eb4",.22,STR,rel=2.5,shape=.35);eyes(52,4,.22);s.hit(tree[1],278,.16,-.5,"far",bright=5000);s.note(harp,"C3",285,5,.34,-.3,"mid",hold=False);s.note(harp,"G4",286,4,.26,-.3,"mid",hold=False)
if __name__=="__main__":
    x=s.mix(3.0,.95,wet=dict(near=.2,mid=.34,far=.6));master(x,"out/menagerie",squeeze=2.3,thr=-4,eq=[(25,-24),(40,-10),(70,-3),(120,-1),(250,0),(700,.5),(2000,1),(6000,.5),(12000,-1)]);s.save("out/menagerie-stems.npz")
