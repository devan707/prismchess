# Battle of the Knights: "Ten horses on a small field". G minor, quick. Bows keep the gallop; the horn has the long line over it. In the middle the two sides answer each other, left and right.
from engine import *
BARS=106;c=Clock([(0,124),(32,132),(224,132),(228,126),(290,126),(296,134),(400,134),(412,122),(430,110)],440);s=Score(c,BARS*4,tail=5,seed=41,lead=.6);R=s.rng
horn=Inst("horn","_v[23]_");hs=Inst("horn","_v[12]_");tbn=Inst("tbn","_v[12]_");cl=Inst("cl","_v[12]_");ob=Inst("ob","_v1_");fl=Inst("fl");bsn=Inst("bsn","_v1_");vc=Inst("vc","_v3_");vcp=Inst("vc","_v1_");va=Inst("va","_v2_");vap=Inst("va","_v1_");vn=Inst("vn","_v2");vnp=Inst("vn","_v1");cbp=Inst("cb","_v1_");vcs=Inst("vcsp","_v1_");vas=Inst("vasp","_v1_");pz=Inst("vcpz","_v1_");vpz=Inst("vapz","_v1_");cbz=Inst("cbpz","_v1_");harp=Inst("harp","_mf")
M=B+"Membranophones/Struck Membranophones/";fr=[M+f"Frame Drum/HDrumL_HitMuted_v{v}_rr{r}_Sum.wav" for v in(2,3) for r in(1,2)];fro=[M+f"Frame Drum/HDrumL_Hit_v2_rr{r}_Sum.wav" for r in(1,2)];sn=[M+f"Snare Drum, Rope Tension/Low/RopeSnare_low_ns_Main_vl{v}_rr2.wav" for v in(1,2)];c4=S+"Suspended Cymbal 1/susCymb1_cresc_2s.wav"
A_="D4:3 G4:1 A4:1 Bb4:3 A4:3 F4:1 C4:3.7 r:.3 G4:3 Bb4:1 D5:1 C5:1 Bb4:2 A4:3 G4:1 F#4:3.7 r:.3";Z_="D4:3 G4:1 A4:1 Bb4:3 D5:3 C5:1 D5:2 F5:2 Eb5:2 D5:1 C5:1 G4:3 A4:1 Bb4:2 A4:1 F#4:1 G4:3.7 r:.3";T=A_+" "+Z_
CA=["G2+D3+G3+Bb3"]*2+["F2+C3+F3+A3"]*2+["Eb2+Bb2+G3+Bb3"]*2+["D2+A2+G3+A3","D2+A2+F#3+A3"]+["G2+D3+G3+Bb3"]*2+["Bb2+D3+F3+Bb3","Bb2+D3+F3+D4","Eb2+Bb2+G3+Bb3","C2+C3+G3+Eb4","D2+A2+F#3+C4","G2+D3+G3+Bb3"]
CD=["Eb2+Bb2+G3+Bb3"]*2+["Bb2+D3+F3+Bb3"]*2+["C2+C3+G3+Eb4"]*2+["D2+A2+F#3+C4"]*2+["Eb2+Bb2+G3+Bb3","Eb2+C3+G3+C4","F2+C3+A3+C4","D2+Bb2+F3+Bb3","G2+D3+G3+Bb3","Eb2+C3+G3+C4","D2+A2+G3+A3","D2+A2+F#3+A3"]
def low(h):return midi(h.split("+")[0])
def gallop(bar,C,v,top=False,light=False): # long, short-short: the figure is always there, the weight moves
    for i,h in enumerate(C):
        N=[midi(n) for n in h.split("+")];b=(bar+i)*4;r=low(h)+12 if low(h)<43 else low(h)
        for q in range(4):
            a=(1.25,.85,1.05,.9)[q]*(1+.07*np.sin(i*1.7))
            for d,k in((0,1),(.5,.62),(.75,.74)):
                if light and k<.7 and q%2:continue
                s.note(vcs,r if d==0 and q%2==0 else N[1] if d==0 else r,b+q+d,.3,v*a*k,-.4,"mid",hold=False,ring=.9,stem="ost")
                if top:s.note(vas,(N[2],N[3])[q%2] if d==0 else N[2],b+q+d,.3,v*a*k*.8,.38,"mid",hold=False,ring=.9,stem="ost")
def hoof(bar,n,v): # skin drums under the same figure
    v*=1.32
    for i in range(n):
        b=(bar+i)*4
        for q in range(4):
            if q in(0,2):s.hit(fro[(i+q//2)%2],b+q,v*(1 if q==0 else .78),-.1,"far",stem="drums")
            s.hit(fr[(i+q)%2],b+q+.5,v*.48,.25,"far",stem="drums");s.hit(fr[2+(i+q)%2],b+q+.75,v*.56,.2,"far",stem="drums")
        if i%8==7:[s.hit(sn[j>2],b+3+j*.25,v*(.4+.08*j),.4,"far",stem="drums") for j in range(4)]
def bed(bar,C,v,insts=((vcp,-.25),(vap,.3),(vap,.05)),b2=cbp):
    i=0
    while i<len(C): # hold a chord as long as it lasts
        j=i
        while j+1<len(C) and C[j+1]==C[i]:j+=1
        d=(j-i+1)*4;voices(s,(bar+i)*4,d+.2,"+".join(C[i].split("+")[1:]),v,insts,rel=.8,shape=.3);m=low(C[i]);s.note(b2,m,(bar+i)*4,d,v*1.2,.15,"mid",rel=.6,shape=.2,stem="bass");i=j+1
# 0-7 over the hill
gallop(0,[CA[0]]*8,.30,light=True);gallop(0,[CA[0]]*4,.18,True,True);[s.note(cbz,"G2",b*4,2,.30+.015*b,.1,"mid",hold=False,stem="bass") for b in range(8)];hoof(2,6,.30);bed(4,[CA[0]]*4,.24);s.line(hs,"D4:3 G4:4",20,.36,pan=-.4,bus="far",rel=.8)
# 8-23 the long line, one horn
gallop(8,CA,.40);hoof(8,16,.36);bed(8,CA,.28);s.line(horn,T,32,.54,pan=-.25,rel=.3,stem="mel")
# 24-39 strings above, horn below
gallop(24,CA,.44,True);hoof(24,16,.42);bed(24,CA,.32);s.line(vn,T,96,.62,pan=-.32,rel=.25,stem="mel",attack=.04,players=2);s.line(horn,up(T,-12),96,.46,pan=.1,bus="far",rel=.3,players=2)
s.line(ob,"Bb4:8 C5:4 A4:4 Bb4:8 C5:4 A4:4 Bb4:8 Bb4:8 G4:4 Eb5:4 C5:4 Bb4:3.7 r:.3",96,.28,pan=.4,bus="far",rel=.6);s.hit(c4,160,.26,.3,"far",align=.93)
# 40-55 the two sides: clarinet left, oboe right, then both at once
L="G4:.5 Bb4:.5 Eb5:2 D5:1 Bb4:3 r:1 r:8 Eb4:.5 G4:.5 C5:2 Bb4:1 G4:3 r:1 r:8";Rr="r:8 F4:.5 Bb4:.5 D5:2 C5:1 Bb4:3 r:1 r:8 F#4:.5 A4:.5 D5:2 C5:1 A4:3 r:1"
L2="Bb4:.5 Eb5:.5 G5:2 F5:1 Eb5:1 D5:1 C5:2 A4:.5 C5:.5 F5:2 Eb5:1 D5:3 r:1 Bb4:.5 D5:.5 G5:2 F5:1 Eb5:2 C5:2 D5:4 D5:3.5 r:.5";R2="r:2 G4:.5 Bb4:.5 Eb5:1 C5:2 Eb4:1 G4:1 r:2 C5:.5 A4:.5 F4:1 Bb4:3 r:1 r:2 D4:.5 G4:.5 Bb4:1 G4:2 Eb4:2 A4:2 Bb4:2 A4:1.5 G4:.5 F#4:1.5 r:.5"
gallop(40,CD,.36,light=True);hoof(40,16,.30);bed(40,CD,.28);s.line(cl,L+" "+L2,160,.50,pan=-.6,rel=.15,stem="mel",attack=.02);s.line(ob,Rr+" "+R2,160,.44,pan=.6,rel=.15,stem="mel")
for i,h in enumerate(CD):
    for q in(1,3):s.note(vpz,midi(h.split("+")[2+(q>1)]),(40+i)*4+q,1,.28,(-.3,.3)[q>1],"mid",hold=False)
# 56-73 dust settles: no gallop, only the field
CQ=["G2+D3+G3+Bb3","Eb2+Bb2+G3+Bb3","C2+C3+G3+Eb4","D2+A2+F#3+A3","G2+D3+Bb3+D4","E2+C#3+G3+Bb3","F2+C3+F3+A3","D2+A2+F#3+C4","Eb2+Bb2+G3+Bb3"]
s.line(vc,"D4:6 C4:1 Bb3:1 G3:6 Bb3:2 C4:6 Eb4:2 D4:8 D4:6 F4:2 E4:6 C#4:2 C4:6 A3:2 D4:4 C4:4 Bb3:7.5 r:.5",224,.50,pan=-.25,rel=.5,stem="mel",attack=.05)
for i,h in enumerate(CQ):
    b=224+i*8;voices(s,b,8.3,"+".join(h.split("+")[1:]),.28,((vap,-.2),(vap,.35),(vnp,.05)),rel=1.2,shape=.4);s.note(cbp,low(h),b,8,.32,.15,"mid",rel=.9,shape=.3,stem="bass")
    N=[midi(n) for n in h.split("+")]
    for q,j in((0,1),(1.5,2),(3,3),(4,1),(5.5,3),(7,2)):s.note(harp,N[j]+12,b+q,2,.28,-.35,"mid",hold=False,ring=2.6)
    if i%2:[s.hit(fr[j%2],b+q,.22,.5,"far",stem="drums") for j,q in enumerate((4,4.5,4.75,5,5.5,5.75,6))]
s.line(hs,"r:16 G4:3 Eb4:4 r:9 r:8 Bb4:3 G4:4 r:1",224,.32,pan=.45,bus="far",rel=.9);gallop(72,[CD[0],"D2+A2+F#3+C4"],.30,light=True);s.hit(c4,296,.30,-.3,"far",align=.93)
# 74-89 the charge
gallop(74,CA,.48,True);hoof(74,16,.50);bed(74,CA,.34);s.line(horn,T,296,.62,pan=-.25,rel=.3,players=3,stem="mel");s.line(va,T,296,.42,pan=.3,rel=.25,players=2,stem="mel",attack=.04);voices(s,296,0.1,"G2",.01,((tbn,.4),))
for i in range(0,16,2):s.note(tbn,midi(CA[i].split("+")[1]),296+i*4,7.4 if CA[i]==CA[i+1] else 3.6,.36,.4,"far",rel=.4)
s.line(fl,"r:12 E5:.5 F5:.5 A5:2 r:1 r:12 D5:.5 E5:.5 F#5:2 r:1 r:12 F5:.5 Eb5:.5 D5:2 r:1 r:12 r:4",296,.30,pan=.5,bus="far",rel=.3)
# 90-97 both sides once more, quieter
gallop(90,CD[:8],.36,light=True);hoof(90,8,.32);bed(90,CD[:8],.28);s.line(cl,L,360,.46,pan=-.6,rel=.15,stem="mel",attack=.02);s.line(ob,Rr,360,.40,pan=.6,rel=.15,stem="mel")
# 98-105 away over the other hill
gallop(98,[CA[0]]*5,.30,light=True);hoof(98,4,.26);bed(98,[CA[0]]*6,.24);s.line(hs,"D4:3 G4:1 A4:1 Bb4:3 A4:1 F#4:1 G4:6",394,.36,pan=-.4,bus="far",rel=1,stem="mel")
for j,q in enumerate((412,412.5,412.75,413,414)):s.note(vcs,"G3" if j%2 else "G2",q,.3,.2,-.4,"far",hold=False,ring=.9)
if __name__=="__main__":
    x=s.mix(2.3,.95,wet=dict(near=.16,mid=.28,far=.55));master(x,"out/knights",squeeze=2.6,thr=-5,eq=[(25,-24),(40,-10),(65,-4),(120,-2),(250,0),(600,1),(1800,1.5),(4000,.5),(9000,0)]);s.save("out/knights-stems.npz")
