# Pawns & King: "Eight steps and a voice". A flat major, slow. The harp walks one quiet step at a time, eight to a line, like the row of pawns; one clarinet sings over it, nearly alone.
from engine import *
BARS=47;c=Clock([(0,54),(8,58),(76,58),(88,56),(152,58),(172,54),(182,48),(196,42)],200);s=Score(c,BARS*4,tail=7,seed=61,lead=.6);R=s.rng
harp=Inst("harp","_mf");cl=Inst("cl","_v[12]_");fl=Inst("fl");vap=Inst("va","_v1_");vnp=Inst("vn","_v1");vcp=Inst("vc","_v1_");vc=Inst("vc","_v3_");cbp=Inst("cb","_v1_");hs=Inst("hornm","_v1_");bow=Inst("vibow")
A_="Eb4:2.5 F4:.5 Ab4:1 Bb4:2 Ab4:1 G4:1 Ab4:2.5 G4:.5 F4:1 F4:3.2 r:.8 Db4:1 F4:1 Ab4:2 C5:3 Bb4:1 Ab4:1.5 F4:.5 G4:2 Ab4:3.2 r:.8"
B_="C5:2.5 Db5:.5 C5:1 Bb4:2 G4:2 Ab4:2 C5:1 Eb5:1 F5:3 Eb5:1 Db5:2 Ab4:1 Bb4:1 C5:3.2 r:.8 Bb4:1.5 Ab4:.5 F4:1 G4:1 Ab4:3.4 r:.6"
CA=["Ab2+Eb3+Ab3+C4","G2+Eb3+Bb3+Db4","F2+C3+Ab3+C4","Db3+F3+Ab3+C4","Bb2+F3+Ab3+Db4","C3+Eb3+Ab3+C4","Eb3+F3+Bb3+Db4","Ab2+Eb3+Ab3+C4"];CB=["F2+C3+Ab3+C4","E3+G3+Bb3+C4","Eb3+Ab3+C4+Eb4","Db3+F3+Ab3+Db4","Bb2+F3+Ab3+Db4","Eb3+Ab3+C4+Eb4","Eb3+G3+Bb3+Db4","Ab2+Eb3+Ab3+C4"]
def steps(bar,C,v,o=0): # the pawns: a note to every beat, never hurrying
    for i,h in enumerate(C):
        N=[midi(n) for n in h.split("+")]
        for q,j in enumerate((0,2,3,2) if i%2==0 else (0,1,3,2)):s.note(harp,N[j]+(o if q else 0),(bar+i)*4+q,2,v*(1 if q==0 else .74),-.28,"mid",hold=False,ring=3.6,stem="web")
def bed(bar,C,v,insts,low=True):
    for i,h in enumerate(C):
        voices(s,(bar+i)*4,4.3,"+".join(h.split("+")[1:]),v,insts,rel=1.4,shape=.4)
        if low:m=midi(h.split("+")[0]);s.note(cbp,m-12 if m>46 else m,(bar+i)*4,4.1,v*1.1,.15,"mid",rel=1.1,shape=.3,stem="bass")
two=[(vap,.35),(vap,-.35)];three=[(vcp,-.3),(vap,.3),(vnp,-.05)]
steps(0,[CA[0],CA[0]],.40)
s.line(cl,A_,8,.54,pan=.05,rel=.4,stem="mel",attack=.06);steps(2,CA,.36)
s.line(cl,B_,40,.56,pan=.05,rel=.4,stem="mel",attack=.06);steps(10,CB,.36);bed(10,CB,.22,two)
# the king looks over the wall: strings alone, a muted horn a long way off
CI=["Db3+F3+Ab3+C4","C3+Eb3+Ab3+C4","Bb2+Db3+Gb3+Bb3".replace("Gb","F#"),"Eb3+F#3+Bb3+Db4","Db3+F3+Ab3+Db4".replace("Db3+F3","B2+F#3").replace("Ab3+Db4","B3+Eb4"),"Eb3+G3+Bb3+Db4"]
bed(18,CI,.32,three);s.line(hs,"r:4 C4:1.5 Eb4:.5 Ab4:2 r:4 Bb3:1.5 Db4:.5 F#4:2 r:8",72,.36,pan=-.45,bus="far",rel=.9,stem="mel");s.line(bow,"F5:8 Db5:8",74,.18,pan=.5,bus="far",rel=2)
steps(22,CI[4:],.30)
s.line(fl,A_,96,.46,pan=-.12,rel=.4,stem="mel");steps(24,CA,.36);bed(24,CA,.25,three)
s.line(vc,up(B_,-12),128,.52,pan=-.25,rel=.45,stem="mel",attack=.06);steps(32,CB,.34,12);bed(32,CB,.28,[(vap,.35),(vnp,-.1),(vap,.15)]);s.line(cl,"r:4 G4:4 Eb4:4 Ab4:4 F4:4 Ab4:4 G4:4 Ab4:3.4 r:.6",128,.30,pan=.35,bus="far",rel=.7)
# the first tune again, and the steps stop one by one
s.line(cl,"Eb4:2.5 F4:.5 Ab4:1 Bb4:2 Ab4:1 G4:1 Ab4:2.5 G4:.5 F4:1 F4:3.2 r:.8 Db4:1 F4:1 C4:2 Eb4:5",160,.50,pan=.05,rel=.8,stem="mel",attack=.06);steps(40,CA[:4],.34);bed(40,CA[:4],.22,two)
for b,n in((176,"Bb2"),(177,"F3"),(178,"Ab3"),(180,"Ab2"),(181,"Eb3"),(182,"C4"),(184,"Ab3")):s.note(harp,n,b,3,.32,-.28,"mid",hold=False,stem="web")
s.note(cbp,"Ab1",180,7,.26,.15,"mid",rel=3,shape=.3,stem="bass");voices(s,180,7,"Eb3+C4",.22,two,rel=3,shape=.3)
if __name__=="__main__":
    x=s.mix(3.0,.95,wet=dict(near=.2,mid=.32,far=.6));master(x,"out/king",squeeze=2.2,thr=-3,eq=[(25,-24),(40,-10),(70,-3),(120,-.5),(250,0),(700,0),(2500,.5),(6000,0),(12000,-1)]);s.save("out/king-stems.npz")
