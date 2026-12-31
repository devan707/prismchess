# Mini Chess: "Small rooms". F major, light and quick: plucked strings trading a tune, and one slower room in the middle.
from engine import *
BARS=88;c=Clock([(0,112),(16,116),(140,116),(144,110),(204,110),(208,116),(330,116),(346,104),(356,92)],360);s=Score(c,BARS*4,tail=4.5,seed=51,lead=.6);R=s.rng
vnz=Inst("vnpz","_v1");vnz2=Inst("vnpz","_v2");vpz=Inst("vapz","_v1_");vpz2=Inst("vapz","_v2_");pz=Inst("vcpz","_v1_");cbz=Inst("cbpz","_v1_");harp=Inst("harp","_mf");flst=Inst("flst","_v[12]_");cl=Inst("cl","_v[12]_");fl=Inst("fl");vap=Inst("va","_v1_");va=Inst("va","_v2_");vnp=Inst("vn","_v1");vcp=Inst("vc","_v1_");vc=Inst("vc","_v3_");bsn=Inst("bsn","_v1_");glock=Inst("glock","_soft_");cbp=Inst("cb","_v1_")
A_="C5:.5 A4:.5 F4:.5 A4:.5 C5:1 D5:.5 C5:.5 A4:1 r:.5 F4:.5 A4:1 r:1 Bb4:.5 D5:.5 F5:1 E5:.5 D5:.5 C5:.5 Bb4:.5 G4:1 r:.5 E4:.5 G4:1 r:1 C5:.5 A4:.5 F4:.5 A4:.5 C5:1 F5:1 F#5:1 r:.5 E5:.5 D5:.5 C5:.5 A4:1 Bb4:.5 D5:.5 G5:1 F5:.5 E5:.5 D5:.5 C5:.5 A4:.5 C5:.5 F5:1 r:2"
B_="D5:.5 r:.5 A4:.5 r:.5 F4:.5 A4:.5 D5:1 C#5:.5 r:.5 A4:.5 r:.5 E4:.5 G4:.5 C#5:1 D5:.5 E5:.5 F5:1 A5:1 F5:.5 D5:.5 B4:1 r:.5 D5:.5 G5:1 F5:1 E5:.5 r:.5 C5:.5 r:.5 G4:.5 C5:.5 E5:1 E5:.5 D5:.5 C5:.5 Bb4:.5 G4:1 r:1 A4:.5 C5:.5 F5:1 Db5:.5 F5:.5 Bb4:1 C5:.5 Bb4:.5 G4:.5 E4:.5 C4:1 r:1"
# two chords to a bar: bass, then the two notes above
HA="F2 A3 C4|C3 A3 C4|D3 F3 A3|A2 F3 A3|Bb2 F3 D4|G2 F3 Bb3|C3 E3 Bb3|G2 E3 Bb3|A2 F3 C4|F2 A3 C4|D3 F#3 C4|A2 F#3 C4|G2 D3 Bb3|C3 E3 Bb3|F2 A3 C4|C3 A3 C4".split("|")
HB="D3 F3 A3|A2 F3 A3|A2 E3 G3|E3 G3 C#4|D3 F3 A3|A2 F3 A3|G2 F3 B3|B2 D3 G3|C3 E3 G3|G2 E3 C4|Bb2 E3 G3|C3 E3 Bb3|A2 F3 C4|Bb2 F3 Db4|C3 E3 Bb3|C3 E3 G3".split("|")
def pl(seq,bar,v,inst=vnz,pan=-.3,alt=None,**k):
    b=bar*4
    for i,(n,d) in enumerate(parse(seq)):
        if n!="r":
            w=v*(1.12 if b%2==0 else .92 if b%1==0 else .84)*(1+.08*np.sin((b-bar*4)/32*np.pi*2))
            s.note(inst,n,b,d,w,pan,"near",hold=False,stem="mel",bright=7000,**k)
            if alt:s.note(alt[0],n,b,d,w*alt[1],pan+alt[2],"mid",hold=False,late=.008,**k)
        b+=d
def comp(bar,H,v,style=0):
    for i,h in enumerate(H):
        lo,a,z=h.split();b=bar*4+i*2;s.note(cbz,midi(lo)-(12 if midi(lo)>50 else 0),b,1,v*1.05,.1,"mid",hold=False,ring=1.6,stem="bass");s.note(pz,lo,b,1,v*.8,.15,"mid",hold=False,ring=1.6)
        for q in((1,),(.5,1.5),(1,1.5))[style if style<2 else i%2*2]:
            for n in(a,z):s.note(vpz,n,b+q,.5,v*.66,.38,"mid",hold=False,ring=1.4)
def harpy(bar,H,v,o=12):
    for i,h in enumerate(H):
        L=[midi(n) for n in h.split()]
        for q,n in zip((0,.5,1,1.5),(L[1]+o,L[2]+o,L[1]+2*o if L[1]+2*o<86 else L[1]+o,L[2]+o)):s.note(harp,n,bar*4+i*2+q,1,v*(1 if q==0 else .72),-.45,"mid",hold=False,ring=1.6)
def pad(bar,H,v,insts=((vap,.3),(vap,-.1))):
    for i,h in enumerate(H):
        L=h.split()
        for n,(ins,p) in zip(L[1:],insts):s.note(ins,n,bar*4+i*2,2.1,v,p,"far",rel=.5,shape=.25)
# 0-3 tuning up on tiptoe
comp(0,HA[:4]+["Bb2 F3 D4","C3 E3 Bb3","F2 A3 C4","C3 E3 Bb3"],.36)
pl(A_,4,.52);comp(4,HA,.36)                                                     # 4 the tune, violins plucked
pl(A_,12,.50,vnz,-.3,(flst,.62,.7));comp(12,HA,.36,2);harpy(12,HA,.24)               # 12 flute doubles it
pl(B_,20,.52,vpz2,.25);pl(up("r:4 r:3 E5:.5 G5:.5 r:7 G4:.5 B4:.5 r:4 r:3 C5:.5 G4:.5 r:8",0),20,.36,vnz,-.45);comp(20,HB,.36);pad(20,HB,.20) # 20 the violas' turn
pl(A_,28,.50,vnz2,-.3);comp(28,HA,.38,1);pad(28,HA,.22);s.line(cl,"F4:4 F4:4 D4:4 E4:4 F4:4 F#4:4 G4:2 G4:2 A4:3.6 r:.4",112,.30,pan=.35,bus="far",rel=.4)
# 36-51 the slower room: the bows come out, one plucked line walks under them
HC="Bb2 F3 D4|A2 F3 C4|G2 D3 Bb3|F2 C3 A3|Eb2 Bb3 G4|F2 C3 A3|D3 F#3 C4|D2 F#3 A3|G2 D3 Bb3|G2 Db4 E3|F2 C4 A3|D3 F3 Bb3|Eb3 G3 C4|E3 G3 C4|F2 Bb3 C4|F2 A3 C4".replace("G2 Db4 E3","Bb2 E3 Db4").replace("F2 C4 A3","A2 F3 C4").replace("Eb2 Bb3 G4","Eb2 G3 Bb3").split("|")
s.line(va,"D4:3 F4:1 Eb4:3 C4:1 Bb3:3 D4:1 C4:3.6 r:.4 G4:3 Bb4:1 A4:3 F4:1 F#4:3 A4:1 D4:3.6 r:.4 Bb4:3 G4:1 Db5:3 Bb4:1 A4:3 C5:1 F4:3.6 r:.4 G4:2 C5:2 Bb4:2 G4:2 F4:4 A4:3.5 r:.5".replace("Eb4:3 C4:1 Bb3","F4:3 C4:1 Bb3"),144,.48,pan=-.2,rel=.4,stem="mel",attack=.05)
for i,h in enumerate(HC):
    L=[midi(n) for n in h.split()];b=144+i*4;s.note(cbp,L[0]-(12 if L[0]>48 else 0),b,4,.28,.15,"mid",rel=.6,stem="bass")
    for n,(ins,p) in zip(L[1:],((vap,.35),(vnp,.05))):s.note(ins,n,b,4.2,.26,p,"far",rel=.9,shape=.35)
    for q,n in zip((0,1,2,3,3.5),(L[0],L[1],L[2],L[1]+12,L[2])):s.note(pz if n<60 else vpz,n,b+q,1,.36*(1 if q==0 else .8),.3,"mid",hold=False,ring=2)
    if i%4==3:[s.note(harp,n+12,b+2+j*.25,2,.22,-.4,"mid",hold=False,ring=2.5) for j,n in enumerate((L[1],L[2],L[1]+12,L[2]+12))]
# 52 the tune goes to the cellos, violins skip over it
pl(up(A_,-12),52,.56,pz,.2);comp(52,HA,.28,1);pl("r:2 F5:.5 E5:.5 F5:1 r:2 C5:.5 D5:.5 F5:1 r:2 G5:.5 F5:.5 D5:1 r:2 E5:.5 D5:.5 C5:1 r:2 A5:.5 G5:.5 F5:1 r:2 D5:.5 E5:.5 F#5:1 r:2 D5:.5 C5:.5 Bb4:1 r:2 C5:.5 F5:.5 A5:1",52,.36,vnz,-.45);pad(52,HA,.20)
pl(B_,60,.52,vnz2,-.3,(harp,.55,.1));comp(60,HB,.38,2);s.line(bsn,"D3:4 A2:4 D3:4 G2:4 C3:4 Bb2:4 A2:2 Bb2:2 C3:3.5 r:.5",240,.28,pan=.45,bus="far",rel=.3)
pl(A_,68,.50,vnz,-.3,(vpz,.7,.6));comp(68,HA,.36);harpy(68,HA,.24);s.line(fl,"C5:4 A4:4 D5:4 E5:4 F5:4 D5:4 D5:2 E5:2 F5:3.5 r:.5",272,.28,pan=.4,bus="far",rel=.5)
pl(A_,76,.54,vnz2,-.3,(flst,.6,.7));comp(76,HA,.40,1);pad(76,HA,.26,((vap,.3),(vnp,-.1)));harpy(76,HA,.24)
for i in(0,2,4,6):s.note(glock,("C6","D6","C6","D6")[i//2],304+i*4,2,.22,.45,"mid",hold=False)
# 84-87 lights out, one room after another
comp(84,HA[:2]+["Bb2 F3 D4","C3 E3 Bb3"],.30);pl("C5:.5 A4:.5 F4:.5 A4:.5 C5:1 r:1 r:1 D5:.5 Bb4:.5 G4:1 r:1",84,.40);pl("A4:.5 F4:.5 C5:1 r:2",86,.34);s.note(cbz,"F2",344,2,.34,.1,"mid",hold=False);s.note(harp,"F4",347,2,.26,-.3,"mid",hold=False);s.note(cbz,"F2",348,2,.32,.1,"mid",hold=False);s.note(harp,"F3",348,2,.28,-.3,"mid",hold=False)
if __name__=="__main__":
    x=s.mix(1.7,1.,wet=dict(near=.20,mid=.26,far=.5));master(x,"out/mini",top=-8,squeeze=2.4,thr=-3,eq=[(25,-24),(40,-10),(70,-3),(120,-1),(250,0),(800,0),(2500,.5),(6000,0),(12000,-1)]);s.save("out/mini-stems.npz")
