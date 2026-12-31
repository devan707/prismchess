# The Knight Before Christmas: "Something under the snow". G major, in three. A music box and sleigh bells; then the same tune again, note for note, with Krampus's chords under it.
from engine import *
c=Clock([(0,92),(12,98),(60,98),(108,96),(112,90),(156,90),(160,96),(204,96),(208,100),(252,100),(256,94),(276,76),(284,56),(300,46)],300);s=Score(c,288,tail=6,seed=24,lead=.6);R=s.rng
glock=Inst("glock","_soft_");harp=Inst("harp","_mf");fl=Inst("fl");cl=Inst("cl","_v[12]_");bsn=Inst("bsn","_v1_");hm=Inst("hornm","_v1_")
vn=Inst("vn","_v2");vnp=Inst("vn","_v1");va=Inst("va","_v2_");vap=Inst("va","_v1_");vc=Inst("vc","_v3_");vcp=Inst("vc","_v1_");pz=Inst("vcpz","_v1_");vpz=Inst("vapz","_v1_");cbz=Inst("cbpz","_v1_");cb=Inst("cb","_v1_");tr=Inst("vctr","_v1_");vtr=Inst("vatr","_v1_");bell=Inst("tbell","_(p|pp)_")
SB=S+"Sleigh Bells/";jh=[SB+f"Sleighbells_Hit_rr{i}_Mid.wav" for i in(1,2)];js=[SB+"sleighbell2_shake1.wav",SB+"sleighbell1_shake1.wav"];tri=S+"Triangles/Triangle3_HitFM_v1_rr1_Mid.wav";wc=S+"Mark Trees/Legacy/windchimes_slowAsc1.wav";wd=S+"Mark Trees/Legacy/windchimes_slowDesc1.wav"
import glob;tri=sorted(glob.glob(S+"Triangles/*HitM_v1*"))[0]
def tine(f,vel): # one tooth of a music box comb: a small steel bar, with the little click of the pin letting go
    n=int(min(3.2,2.2*(660/f)**.35)*SR);t=np.arange(n)/SR;r=R.uniform(-1,1);x=np.zeros(n);d=2.0*(f/660)**.45
    for k,a,q in((1,1,1),(1.0017,.35,.8),(2.0,.10*vel,1.8),(3.01,.035,2.6),(6.27,.16*(.5+vel),5.5),(17.55,.03*vel,16)):
        if f*k<16000:x+=a*np.sin(2*np.pi*f*k*2**(r/1200)*t+R.uniform(0,.6))*np.exp(-t*d*q)
    k=int(.012*SR);x[:k]+=.10*R.standard_normal(k)*np.exp(-np.arange(k)/SR*420);x*=np.minimum(1,t/.0012);x+=.05*np.sin(2*np.pi*410*t)*np.exp(-t*45);return np.stack([x,np.roll(x,9)],1)
def box(seq,beat,vel=.5,pan=.05,late=0,bus="near",ped=1,stem="mel"):
    b=beat;T=parse(seq);tot=sum(d for _,d in T)
    for n,d in T:
        if n!="r":
            for q in n.split("+"):
                m=midi(q);v=vel*(1+.12*np.sin(np.pi*min(1,(b-beat)/tot*1.1)))*R.uniform(.94,1.05);s.put(tine(hz(m),v),s.c(b)+late+R.normal(0,.006),v*v*.30,pan+(m-79)*.012,bus,.8,stem)
                if m>=78:s.note(glock,m,b,d,v*.50,pan,"mid",hold=False,late=late,stem=stem)
        b+=d
# the tune, sixteen bars of three
TA="D5:2 G5:1 F#5:1 D5:2 E5:2 A5:1 E5:1 C#5:2 E5:2 G5:1 D5:2 B4:1 C5:1 B4:1 A4:1 A4:2 r:1"
TB="D5:2 G5:1 F#5:1 D5:2 E5:2 A5:1 E5:1 C#5:2 C6:1 B5:1 G5:1 G5:2 Eb5:1 D5:1 F#5:1 A5:1 G5:3"
T=TA+" "+TB
LIGHT=[("G2","B3 D4"),("G2","A3 D4"),("A2","C#4 G4"),("C#3","A3 E4"),("C3","E3 G3"),("B2","D3 G3"),("A2","E3 C4"),("D3","F#3 C4"),("G2","B3 D4"),("G2","A3 D4"),("A2","C#4 G4"),("C#3","A3 E4"),("C3","E3 G3"),("Eb3","G3 C4"),("D3","F#3 C4"),("G2","D3 B3")]
DARK=[("E2","G3 B3"),("D2","F#3 B3"),("C2","F#3 A3"),("A#1","E3 F#3"),("B1","G3 E4"),("G#1","D3 B3"),("A1","E3 C4"),("B1","D#3 F#3"),("E2","G3 B3"),("D2","F#3 B3"),("C2","F#3 A3"),("A#1","E3 F#3"),("C2","E3 G3"),("Eb2","G3 C4"),("D2","F#3 C4"),("E2","G3 B3")]
def bells(b0,bars,v,skip=.0): # a horse at a walk, somewhere down the lane
    for i in range(bars):
        for q,w in((0,1),(1,.55),(2,.68)):
            if R.random()>=skip:s.hit(jh[(i+int(q))%2],b0+i*3+q,1.9*v*w*(1+.1*np.sin(i/5)),.38,"far",bright=13000,spread=.012,stem="bells")
def harpbars(b0,ch,v,fig=0):
    for i,(lo,up) in enumerate(ch):
        u=up.split();b=b0+i*3;s.note(harp,lo,b,3,v,-.35,"mid",hold=False)
        if fig==0:
            for q,n in zip((1,2),u):s.note(harp,n,b+q,2,v*.8,-.3,"mid",hold=False,ring=2.6)
        else:
            for q,n in zip((.5,1,1.5,2,2.5),(u[0],u[1],midi(lo)+24,u[1],u[0])):s.note(harp,n,b+q,2,v*.66,-.3,"mid",hold=False,ring=2.2)
def pad(b0,ch,v,insts,bars=1,sh=.3):
    for i,(lo,up) in enumerate(ch):
        for n,(ins,p) in zip(up.split(),insts):s.note(ins,n,b0+i*3,3.15,v,p,"far",rel=.9,shape=sh)
# 0: snow, and bells coming nearer
s.hit(wc,0,.20,.4,"far",bright=6000);bells(3,3,.22);harpbars(0,[("G2","D4 G4"),("G2","D4 A4"),("G2","D4 G4"),("D3","A3 C4")],.38,1);s.note(cb,"G2",3,9.2,.28,.2,"mid",rel=1.2)
# 12: the box alone, a harp under it
box(T,12,.60);bells(12,16,.25,.05);harpbars(12,LIGHT,.36);pad(36,LIGHT[8:],.22,[(vap,.3),(vap,.1)])
# 60: again, with strings, and a flute that joins at the second half
box(T,60,.56);bells(60,16,.30,.05);harpbars(60,LIGHT,.34,1);pad(60,LIGHT,.31,[(vap,.35),(vnp,-.35)])
for i,(lo,_) in enumerate(LIGHT):s.note(vcp,lo,60+i*3,3.1,.34,-.2,"mid",rel=.8,stem="bass")
s.line(fl,TB,84,.40,pan=-.3,bus="far",rel=.3,stem="mel");s.line(vc,"B3:3 A3:3 G3:3 A3:3 C4:3 B3:3 C4:3 A3:2.6 r:.4",60,.33,pan=-.25,rel=.6)
# 108: the lane goes quiet
s.hit(wd,106,.17,-.4,"far",bright=5000);s.note(cb,"E2",108,4.3,.36,.15,"mid",rel=1);s.note(bsn,"E3",109,2.6,.34,.3,"far",rel=.6)
for q,n in((108,"E2"),(110,"B2")):s.note(pz,n,q,2,.42,.1,"mid",hold=False)
# 112: Krampus's waltz: a clarinet down low, bows on tiptoe
W="E3:2 G3:1 B3:2 A#3:1 C4:1 B3:1 A3:1 E3:2.7 r:.3 F#3:1 A3:1 C4:1 B3:1 A3:1 F#3:1 G3:1 E3:1 F#3:1 D#3:2.6 r:.4 E3:2 G3:1 B3:1 D4:1 E4:1 C4:2 B3:1 C4:1 A3:1 F3:1 G3:2 F#3:1 D#3:1 F#3:1 A3:1 G3:1 F#3:1 D#3:1 E3:2.6 r:.4"
OOM=[("E2","G3 B3"),("G2","G3 C#4"),("A2","A3 C4"),("E2","G3 B3"),("F#2","A3 C4"),("B2","A3 D#4"),("E2","G3 B3"),("B2","F#3 A3"),("E2","G3 B3"),("G#2","E3 D4"),("A2","E3 C4"),("F2","A3 C4"),("B2","G3 E4"),("B2","A3 D#4"),("E2","G3 B3"),("E2","G3 B3")]
OOM[1]=("E2","G3 C#4")
s.line(cl,W,112,.52,pan=-.22,rel=.2,stem="mel",attack=.03);s.line(bsn,W,112,.30,pan=.3,bus="far",rel=.25,oct=-1)
for i,(lo,up) in enumerate(OOM):
    b=112+i*3;s.note(cbz,lo,b,2,.46,.15,"mid",hold=False,stem="bass");s.note(pz,midi(lo)+12,b,2,.32,.05,"mid",hold=False)
    for q in(1,2):
        for n in up.split():s.note(vpz,n,b+q,1,.27+.03*(q==1),.35,"mid",hold=False)
    if i in(3,7,11,14):s.hit(js[0],b+1,.13,.6,"far",speed=.72,bright=2600,maxs=2.2,stem="bells") # his bells are not the sleigh's
for i in(8,10,12):
    for n,p in((OOM[i][1].split()[0],.35),(OOM[i][1].split()[1],-.3)):s.note(vtr,n,112+i*3,6,.20,p,"far",rel=.8,shape=.45)
# 160: the same tune in the box, but the floor under it moves
box(T,160,.55,pan=.1);
for i,(lo,up) in enumerate(DARK):
    b=160+i*3;s.note(cb,lo,b,3.1,.42,.12,"mid",rel=.5,stem="bass");s.note(bsn,midi(lo)+12,b,2.9,.30,.3,"far",rel=.4);s.note(harp,midi(lo)+12,b,3,.34,-.35,"mid",hold=False)
    for n,p in zip(up.split(),(.35,-.3)):s.note(vtr if i%8 in(2,3,5) else vap,n,b,3.15,.27,p,"far",rel=.8,shape=.35)
bells(160,16,.13,.45);s.note(bell,"B3",160,3,.28,-.5,"far",hold=False,bright=2200);s.note(bell,"E4",184,3,.26,-.5,"far",hold=False,bright=2200)
s.line(hm,"B3:3 F#3:3 A3:3 A#3:3 C4:3 C4:3 C4:3 B3:2.5 r:.5",184,.28,pan=-.45,bus="far",rel=.6)
# 208: morning: the strings take the tune, the box runs round them
s.line(vn,T,208,.52,pan=-.3,rel=.35,oct=0,stem="mel",attack=.05);s.line(va,T,208,.40,pan=.25,rel=.35,oct=-1);bells(208,16,.32,.03);harpbars(208,LIGHT,.36,1)
for i,(lo,up) in enumerate(LIGHT):
    b=208+i*3;u=[midi(n) for n in up.split()];s.note(vcp,lo,b,3.1,.38,-.2,"mid",rel=.8,stem="bass");s.note(cb,midi(lo)-(12 if midi(lo)>45 else 0),b,3.1,.30,.15,"mid",rel=.6)
    for n,p in zip(up.split(),(.35,.1)):s.note(vap,n,b,3.15,.28,p,"far",rel=.8)
    for q,n in zip((.5,1,1.5,2,2.5),(u[0]+24,u[1]+24,u[1]+24 if i%2 else u[0]+36,u[1]+24,u[0]+24)):
        m=n if n<=91 else n-12;v=.33*R.uniform(.9,1.1);s.put(tine(hz(m),v),s.c(b+q)+R.normal(0,.006),v*v*.30,.35,"near",.8,"obb")
s.line(cl,"B3:3 A3:3 C#4:3 A3:3 G3:3 B3:3 C4:3 F#3:3 B3:3 A3:3 C#4:3 A3:3 G3:3 C4:3 C4:3 B3:3",208,.30,pan=.3,bus="far",rel=.4)
for i in(0,4,8,12,15):s.hit(tri,208+i*3,.20,.5,"far")
# 256: the spring runs down. The last note but one is his.
box("D5:2 G5:1 F#5:1 D5:2 E5:2 A5:1 E5:1 C#5:2 C6:1 B5:1 G5:1 G5:2 Eb5:1 D5:1 F#5:1 A5:1",256,.54);bells(256,5,.22,.2)
for i,k in enumerate((8,9,10,11,12,13,14)):
    lo,up=LIGHT[k];s.note(harp,lo,256+i*3,3,.33,-.35,"mid",hold=False)
    for n,p in zip(up.split(),(.3,-.2)):s.note(vap,n,256+i*3,3.2,.25,p,"far",rel=1,shape=.3)
box("G5:2.5 Eb5:2",277,.46);s.note(cb,"C2",277,3.6,.36,.15,"mid",rel=1.2);s.note(bsn,"Eb3",278,2.4,.27,.3,"far",rel=.8);s.note(vtr,"C4",277,4,.2,.3,"far",rel=1,shape=.5)
box("D5:1 G4+B4+G5:3",282,.40);s.note(harp,"G2",283,3,.36,-.3,"mid",hold=False)
for n,p in(("G3",-.2),("B3",.3),("D4",.1)):s.note(vap,n,283,4,.26,p,"far",rel=2.5,shape=.4)
s.hit(jh[0],284.5,.13,.4,"far",bright=6000)
if __name__=="__main__":
    x=s.mix(2.5,.95,wet=dict(near=.24,mid=.32,far=.58));master(x,"out/christmas",eq=[(25,-24),(40,-10),(70,-3),(120,-1),(250,0),(500,1),(1500,.5),(4000,-1.5),(9000,-3)]);s.save("out/christmas-stems.npz")
