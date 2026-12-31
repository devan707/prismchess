# House of Mirrors: "Both sides of the glass". Every phrase is played on the left, then comes back from the right, backwards: the same notes in reverse order over the real sound turned round.
# In the middle the tune itself is turned upside down round A, which moves it from A major to its mirror, F major.
from engine import *
c=Clock([(0,62),(8,66),(200,66),(214,56),(224,50)],224);s=Score(c,216,tail=7,seed=8,lead=.6);R=s.rng
chime=Inst("chime");vib=Inst("vib");bow=Inst("vibow");glass=Inst("glass");harp=Inst("harp","_mf");vap=Inst("va","_v1_");vnp=Inst("vn","_v1");vcp=Inst("vc","_v1_");cb=Inst("cb","_v1_");fl=Inst("fl");psal=Inst("psal");tri=__import__("glob").glob(S+"Triangles/*HitM_v1*")[0]
def ons(seq):
    b=0;o=[]
    for n,d in parse(seq):
        if n!="r":o+=[(b,q,d) for q in n.split("+")]
        b+=d
    return o
def phrase(P,b0,v,M=14,insts=(("chime",1,-.45),),back=.8,echo=.85): # forwards on one side, backwards on the other
    bank=dict(chime=chime,vib=vib,harp=harp,bow=bow);O=ons(P)
    tmp=Score(s.c,216,tail=7,seed=int(b0)+5,lead=.6)
    for b,n,d in O:
        w=v*(.88+.2*np.sin(np.pi*min(1,b/15+.1)))
        for k,g,p in insts:
            o=12 if k=="glow" else 0;s.note(bank[k],n,b0+b,d,w*g,p,"mid",hold=False,late=.012 if k!="chime" else 0,stem="mel");tmp.note(bank[k],n,b0+b,d,w*g,0,"mid",hold=False)
        # its reflection: the note that was last comes first
        for k,g,p in insts:s.note(bank[k],n,b0+16+M-b,d,w*g*back,-p,"mid",hold=False,bright=5200,stem="mel")
    x=tmp.bus["mid"];T=(s.c(b0)+s.c(b0+M+2)+0) # turn the sound round so each note swells up into its own reflection
    a=int((s.c(b0)+.6-.05)*SR);e=int((s.c(b0+M)+.6+1.6)*SR);seg=x[a:e][::-1].copy();z=int(.8*SR);seg[:z]*=np.linspace(0,1,z)[:,None]**2
    at=s.c(b0+16+M)-(s.c(b0+M)+1.6+.0)+s.c(b0+M)+1.6-(e-a)/SR # the old start lands where the reflection ends
    at=s.c(b0+16+M)+.05-(e-a)/SR
    seg=sosfilt(butter(1,4200,fs=SR,output="sos"),seg,axis=0);s.put(seg,at,echo,-insts[0][2]*.8,"far",1.,stem="rev")
def chords(b0,L,v,insts,low=None,mirror=True): # four chords, then the same four the other way
    L=L+(L[::-1] if mirror else [])
    for i,h in enumerate(L):
        N=h.split("+")
        for n,(ins,p) in zip(N[1:],insts):s.note(ins,n,b0+i*4,4.5,v,p,"far",rel=1.6,shape=.45)
        s.note(harp,N[0],b0+i*4,4,.38,-.1,"mid",hold=False)
        if low:s.note(low,N[0],b0+i*4,4.3,v*1.05,.1,"mid",rel=1.2,shape=.35,stem="bass")
P1="r:.5 F#4:.5 A4:1 C#5:2 E5:1.5 C#5:.5 A4:1 B4:1 D5:1 C#5:1 F#4:2 G#4:1 B4:1 E4:2"
C1=["D3+A3+C#4+F#4","F#2+A3+C#4+E4","B2+A3+D4+F#4","E3+G#3+B3+D4"]
P2="E5:.5 G#5:.5 B5:1 G#5:1 E5:1 F#5:.5 E5:.5 C#5:1 A4:2 C#5:1 E5:.5 A5:1.5 G#5:1 F#5:1 C#5:1 A4:2"
C2=["C#3+G#3+B3+E4","D3+A3+C#4+F#4","E3+A3+C#4+E4","F#2+A3+C#4+E4"]
turn=lambda P:" ".join(f"{q.split(':')[0] if q[0]=='r' else NM(138-midi(q.split(':')[0]))}:{q.split(':')[1]}" for q in P.split())
def NM(m):return ["C","C#","D","Eb","E","F","F#","G","G#","A","Bb","B"][m%12]+str(m//12-1)
P3=turn(P1);C3=["Bb2+F3+A3+D4","D3+F3+A3+C4","A2+F3+A3+C4","G2+D3+Bb3+D4"]
soft=[(vap,.3),(vap,-.3),(vnp,.1)];thin=[(vap,.35),(vap,-.35)]
def glow(b,n,d,v,p):s.note(bow,n,b,d,v,p,"far",rel=1.8,shape=.4)
def rim(b,n,d,v,p):s.note(glass,n,b,d,v,p,"far",rel=2,shape=.5)
# 0-7 an empty room
rim(0,"C#5",7,.30,-.5);rim(2,"F#5",6,.24,.5);s.note(cb,"D2",1,8,.28,0,"mid",rel=2,shape=.45);glow(4,"A4",5,.24,.3);s.note(harp,"D3",4,4,.34,-.1,"mid",hold=False);s.note(harp,"A3",5,4,.28,.1,"mid",hold=False)
# 8-39 first phrase, first reflection
phrase(P1,8,.56);chords(8,C1,.24,thin,cb)
phrase(P2,40,.53,insts=(("chime",1,.45),("vib",.6,.4)));chords(40,C2,.28,soft,vcp)
# 72 the first phrase again, two mirrors now: the harp starts the reflection before the chimes are done
phrase(P1,72,.52,insts=(("vib",1,-.4),("chime",.55,-.5)));chords(72,C1,.30,soft,vcp)
for b,n,d in ons(P1):s.note(harp,midi(n)+12,72+4+b,d,.27,.55,"far",hold=False,stem="ctr") if b<12 else None
for b,n,d in ons(P1):s.note(harp,midi(n)+12,72+16+14-b+2,d,.25,-.55,"far",hold=False,stem="ctr") if b>2 else None
for b,n,d in((72,"C#5",7),(80,"F#5",7),(88,"F#5",7),(96,"C#5",7)):rim(b,n,d,.20,.5*(-1)**(b//8))
# 104 through the glass: upside down, and in the other key
phrase(P3,104,.55,insts=(("chime",1,.45),("harp",.62,.35)));chords(104,C3,.31,soft,vcp)
s.line(fl,"r:2 A4:6 G4:4 F4:3.6 r:.4 F4:4 G4:4 A4:6",104,.24,pan=-.35,bus="far",rel=1.2);s.note(cb,"D2",112,4,.26,.1,"mid",rel=1);s.note(cb,"Bb1",132,4.3,.28,.1,"mid",rel=1.5)
for b,n,d in((104,"D5",8),(120,"D5",8)):rim(b,n,d,.20,-.4)
# 136 back again, the fullest it gets
phrase(P2,136,.58,insts=(("vib",1,-.4),("chime",.7,-.45)));chords(136,C2,.34,soft,vcp)
s.line(vnp,"G#4:4 A4:4 C#5:4 A4:4 A4:4 C#5:4 A4:4 G#4:4",136,.33,pan=.2,bus="far",rel=1.2,players=2)
for i,h in enumerate(C2+C2[::-1]):
    N=[midi(n) for n in h.split("+")]
    for q,n in zip((.5,1,1.5,2,2.5,3),(N[1],N[2],N[3],N[1]+12,N[3],N[2]) if i<4 else (N[2],N[3],N[1]+12,N[3],N[2],N[1])):s.note(harp,n,136+i*4+q,3,.24,.4 if i<4 else -.4,"mid",hold=False,stem="ctr")
# 168 one voice, one reflection
phrase(P1,168,.50,insts=(("chime",1,-.5),));chords(168,C1,.22,thin,cb)
for b,n,d in((168,"C#5",8),(184,"F#5",8)):rim(b,n,d,.22,.4)
glow(196,"A4",7,.24,-.3)
# 200 the room is empty
rim(202,"F#5",6,.24,.5);rim(204,"C#5",8,.28,-.5);s.note(cb,"D2",200,10,.28,0,"mid",rel=3,shape=.4);s.note(harp,"A3",201,4,.28,.1,"mid",hold=False);s.note(harp,"D3",202,4,.34,-.1,"mid",hold=False);s.note(chime,"F#4",206,4,.34,.4,"mid",hold=False);s.note(chime,"F#4",209,4,.26,-.4,"far",hold=False)
for b in(24,56,88,120,152,184):s.hit(tri,b,.15,.0,"far")
if __name__=="__main__":
    x=s.mix(4.2,1.1,wet=dict(near=.2,mid=.36,far=.62));master(x,"out/mirrors",squeeze=2.4,thr=-4,eq=[(25,-24),(40,-10),(70,-3),(120,0),(300,.5),(700,0),(2500,0),(6000,-.5),(12000,-2)]);s.save("out/mirrors-stems.npz")
