# Music for The Castle's three rooms, The Gate and The Escape. Eight loops, played by the orchestra in signature-music/tools (all recordings CC0).
# python3 rooms.py name ...   Every note and echo that runs past the end comes in again at the start, so a loop has no seam. Files carry PRE seconds extra at both ends.
import sys
from engine import *
PRE=.25;M=B+"Membranophones/Struck Membranophones/";G=A+"VSCO 1 Percussion/drums/other/ethnic/giant/"
mal={k:G+f"mallet/EthnicLargeMallet_hit_{k}.wav" for k in("pp_1","mf_1","f_1")};skin=[G+f"hand/EthnicLargeHand_hit_{q}.wav" for q in("mp_1","mp_2","mp_3")]
fr=[M+f"Frame Drum/HDrumL_HitMuted_v{v}_rr{r}_Sum.wav" for v in(2,3) for r in(1,2)];fro=[M+f"Frame Drum/HDrumL_Hit_v2_rr{r}_Sum.wav" for r in(1,2)]
bass=[M+f"Bass Drum 1/BDrumNew_hit_v3_rr{i}_Sum.wav" for i in(1,2)];sn=[M+f"Snare Drum, Rope Tension/Low/RopeSnare_low_ns_Main_vl{v}_rr2.wav" for v in(1,2)]
c4=S+"Suspended Cymbal 1/susCymb1_cresc_4s.wav";c2=S+"Suspended Cymbal 1/susCymb1_cresc_2s.wav";gong=S+"Gong 1/gong_p.wav"
I={}
def ins(k,l=None):return I.setdefault((k,l),Inst(k,l))
horn=lambda:ins("horn","_v[23]_");hsoft=lambda:ins("horn","_v[12]_");hmute=lambda:ins("hornm","_v1_");tbn=lambda:ins("tbn","_v[12]_");tuba=lambda:ins("tuba","_v[12]_")
vc=lambda:ins("vc","_v3_");vcp=lambda:ins("vc","_v1_");va=lambda:ins("va","_v2_");vap=lambda:ins("va","_v1_");vn=lambda:ins("vn","_v2");vnp=lambda:ins("vn","_v1");cb=lambda:ins("cb","_v3_");cbp=lambda:ins("cb","_v1_")
vcs=lambda:ins("vcsp","_v1_");vas=lambda:ins("vasp","_v1_");pz=lambda:ins("vcpz","_v1_");vpz=lambda:ins("vapz","_v1_");npz=lambda:ins("vnpz","_v1");cbz=lambda:ins("cbpz","_v1_");vtr=lambda:ins("vntr","_v1");vctr=lambda:ins("vctr","_v1_")
harp=lambda:ins("harp","_mf");cl=lambda:ins("cl","_v[12]_");fl=lambda:ins("fl");flst=lambda:ins("flst");ob=lambda:ins("ob","_v1_");bsn=lambda:ins("bsn","_v1_");mb=lambda:ins("mbira");vib=lambda:ins("vib");bowed=lambda:ins("vibow");glass=lambda:ins("glass");mar=lambda:ins("mar");bell=lambda:ins("tbell","_(p|pp)_");glock=lambda:ins("glock");psal=lambda:ins("psal")
def new(bpm,bars,per=4,seed=1):
    s=Score(Clock([(0,bpm)],bars*per),bars*per,tail=9,seed=seed,lead=1.);s.beats=bars*per;s.per=per;return s
def bed(s,bar,C,v,who,low=None,rel=1.1,shape=.35,lv=1.15): # a chord is held as long as it lasts
    i=0;P=s.per
    while i<len(C):
        j=i
        while j+1<len(C) and C[j+1]==C[i]:j+=1
        d=(j-i+1)*P;n=C[i].split("+");voices(s,(bar+i)*P,d+.15,"+".join(n[1:]),v,who,"mid",rel=rel,shape=shape)
        if low:s.note(low,n[0],(bar+i)*P,d,v*lv,.12,"mid",rel=.7,shape=.2,stem="bass")
        i=j+1
def close(s,name,target,hall=2.8,dark=.9,wet=dict(near=.18,mid=.32,far=.6),eq=None,squeeze=2.2,kb=96):
    x=s.mix(hall,dark,wet=wet);a=int(s.lead*SR);L=int(round(s.c(s.beats)*SR));y=x[a:a+L].copy()
    t=x[a+L:];
    while len(t):k=min(L,len(t));y[:k]+=t[:k];t=t[k:]
    y[-a:]+=x[:a];y=shelf(y,eq or [(25,-24),(40,-10),(70,-4),(130,-1),(260,0),(800,.5),(2500,1),(6000,.5),(12000,0)])
    w=int(.4*SR);z=np.concatenate([y[-w:],y,y[:w]]);m=np.sqrt(np.maximum(avg((z**2).mean(1),w),0))[w:-w]+1e-7;ref=np.sqrt((y**2).mean());over=np.maximum(0,20*np.log10(m/ref)+3);y*=10**(-over*(1-1/squeeze)/20)[:,None]
    p=int(PRE*SR);f="../out/"+name
    for _ in range(4):
        wavfile.write(f+".wav",SR,(np.clip(np.concatenate([y[-p:],y,y[:p]]),-1,1)*32767).astype("<i2"));q=lufs(f+".wav");y*=10**((target-q["I"])/20);pk=abs(y).max()
        if pk>.75:
            e=np.maximum(1,abs(y).max(1)/.75);w=int(.006*SR);e=np.concatenate([e[-3*w:],e,e[:3*w]]);e=avg(maximum_filter1d(e,2*w+1),2*w+1)[3*w:-3*w];y/=e[:,None]
    wavfile.write(f+".wav",SR,(np.clip(np.concatenate([y[-p:],y,y[:p]]),-1,1)*32767).astype("<i2"))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",f+".wav","-map_metadata","-1","-codec:a","libmp3lame","-b:a",f"{kb}k",f+".mp3"],check=True)
    mel=s.stem.get("mel");np.savez(f+"-stems.npz",mel=(mel if mel is not None else np.zeros(1)).astype("f4"),all=x.mean(1).astype("f4"));__import__("pickle").dump(s.log,open(f+".log","wb"))
    print(name,"loop",round(L/SR,4),"s",lufs(f+".mp3"),"seam",round(float(abs(y[0]-y[-1]).max()),4),"usual",round(float(abs(np.diff(y[:,0])).max()),4),round(os.path.getsize(f+".mp3")/1e6,2),"MB")

def locks(): # The Castle, room one: "Tumblers". A lock being picked: plucked strings that click round and round, a clarinet that thinks out loud. Never in a hurry.
    s=new(88,40,seed=3);h=s.hit
    Am="A2+E3+A3+C4";F="F2+C3+A3+C4";Dm="D2+D3+A3+F4";E="E2+B2+G#3+D4";C="C2+C3+G3+E4";Bb="Bb2+D3+F3+Bb3";G7="G2+D3+G3+B3";Es="E2+B2+A3+D4"
    P=[Am,Am,F,F,Dm,Dm,Es,E];Q=[C,G7,Bb,Bb,Am,F,Es,E]
    def click(bar,H,v,top=True): # the lock: eight small turns to a bar, one of them always a little late
        for i,c in enumerate(H):
            r,a,b,d=c.split("+")
            for q,(n,w) in enumerate(((r,1),(None,0),(a,.62),(b,.5),(r,.8),(a,.45),(None,0),(b,.58))):
                if n:s.note(pz(),n,(bar+i)*4+q/2,.5,v*w,-.3,"mid",hold=False,ring=1.6,late=.012*(q==3),stem="ost")
            if top:
                for q,n,w in((1.5,d,.6),(3.5,b,.45)) if i%2 else ((.5,b,.5),(2.5,d,.62)):s.note(npz(),midi(n)+12,(bar+i)*4+q,.5,v*w*.9,.35,"mid",hold=False,ring=1.2)
            h(fr[i%2],(bar+i)*4+1,v*.42,.45,"far",stem="drums");h(fr[1-i%2],(bar+i)*4+3,v*.5,.5,"far",stem="drums")
    click(0,P,.50);bed(s,0,P,.22,[(vap(),.3),(vap(),-.2),(vap(),.1)],cbp())
    for b,n in((3,"C5"),(11,"B4"),(19,"F5"),(27,"G#4"),(29,"B4")):s.note(harp(),n,b,2,.40,.2,"mid",hold=False,ring=3)
    T="E4:1.5 F4:.5 E4:1 C4:1 A3:3 r:1 r:1 A4:1.5 G4:.5 F4:1 E4:2 C4:1.4 r:.6 D4:1.5 E4:.5 F4:1 A4:1 D4:2.4 r:1.6 r:1 E4:1 D4:1 B3:1 G#3:2.4 r:1.6"
    click(8,P,.50);bed(s,8,P,.24,[(vap(),.3),(vap(),-.2),(vap(),.1)],cbp());s.line(cl(),T,32,.52,pan=.08,rel=.35,stem="mel",attack=.04)
    U="G4:2 E4:1 C4:1 D4:2.5 B3:1.4 r:.1 F4:2 D4:1 Bb3:1 F4:3 r:1 E4:2 C5:1.5 B4:.5 A4:2.5 G4:.5 F4:1 E4:2 A4:1 D4:1 G#4:3 r:1"
    click(16,Q,.48,False);bed(s,16,Q,.30,[(vcp(),-.3),(vap(),.3),(vnp(),.05)],cbp());s.line(bsn(),up(U,-12),64,.46,pan=-.15,rel=.35,stem="mel");s.line(fl(),"r:8 r:4 Bb4:1 D5:1 F5:1.6 r:.4 r:8 E5:1.5 D5:.5 B4:2 r:4",64,.32,pan=.4,bus="far",rel=.6)
    click(24,P,.54);bed(s,24,P,.28,[(vcp(),-.3),(vap(),.3),(vap(),.1)],cbp());s.line(vn(),up(T,12).replace("r:.6","r:.6"),96,.44,pan=-.2,rel=.4,stem="mel",attack=.06);s.line(cl(),"C4:4 E4:4 A3:4 C4:4 F4:4 D4:4 D4:4 B3:3.5 r:.5",96,.34,pan=.3,rel=.5)
    for i in range(8):
        for q,k in((0,1),(1.5,2),(3,3)):s.note(mb(),midi(P[i].split("+")[k])+12,(24+i)*4+q,1,.30,.55,"mid",hold=False,ring=2)
    click(32,P,.44);bed(s,32,P,.20,[(vap(),.3),(vap(),-.2),(vap(),.1)],cbp());s.line(hmute(),"r:4 E4:1.5 F4:.5 E4:3 r:7 r:4 D4:1.5 E4:.5 F4:3 r:7",128,.42,pan=-.45,bus="far",rel=.8,stem="mel")
    for b,n in((131,"A5"),(139,"C6"),(147,"D5"),(155,"B5")):s.note(glock(),n,b,2,.20,.4,"far",hold=False,ring=3)
    close(s,"castle-room-1",-19.6,2.6)

def court(): # The Castle, the courtyard: "The Houndmaster". A hunt in six-eight: skin drums, bows, and a hunting horn whose call is a little wrong.
    s=new(92,72,2,seed=5);h=s.hit;t=1/3
    Dm="D2+D3+A3+F4";Eb="Eb2+Eb3+Bb3+G4";Gm="G2+D3+Bb3+D4";A7="A2+E3+G3+C#4";Bb="Bb2+D3+F3+D4";C="C2+E3+G3+C4";F="F2+C3+A3+C4"
    P=[Dm,Dm,Dm,Dm,Eb,Eb,Dm,Dm,Gm,Gm,Dm,Dm,Eb,Eb,A7,A7];Q=[Bb,Bb,F,F,Gm,Gm,A7,A7,Bb,Bb,C,C,Eb,Eb,A7,A7]
    def run(bar,H,v,hi=False): # the pack runs
        for i,c in enumerate(H):
            r,a,b,d=c.split("+");r=midi(r)+12 if midi(r)<43 else midi(r)
            for q,(n,w) in enumerate(((r,1),(r,.42),(a,.6),(r,.82),(a,.42),(b,.6))):
                s.note(vcs(),n,(bar+i)*2+q*t,t,v*w,-.38,"mid",hold=False,ring=.9,stem="ost")
                if hi and q in(0,2,3,5):s.note(vas(),b if q in(0,3) else d,(bar+i)*2+q*t,t,v*w*.8,.36,"mid",hold=False,ring=.9,stem="ost")
    def paws(bar,n,v):
        for i in range(n):
            b=(bar+i)*2;k=dict(bus="far",stem="drums");h(mal["mf_1" if v>.4 else "pp_1"],b,v*1.05,-.1,**k);h(skin[i%3],b+1,v*.8,.1,**k)
            for q,w in((2*t,.55),(1+t,.4),(1+2*t,.6)):h(fr[(i+int(q*3))%4],b+q,v*w,.3,**k)
            if i%8==7:
                for q in range(6):h(fro[q%2],b+q*t,v*(.45+.09*q),(-.4,.4)[q%2],**k)
    w3=[(vap(),.3),(vap(),-.15),(vnp(),.05)]
    run(0,P[:8],.42);paws(0,8,.40);bed(s,0,P[:8],.20,w3,cbp())
    CALL="D4:1 A4:.667 A4:.333 A4:1.6 r:.4 D4:.667 A4:.333 D5:1 A4:1.6 r:.4 Bb4:1 G4:.667 Bb4:.333 Eb4:1.6 r:.4 A4:.667 F4:.333 E4:1 D4:1.7 r:.3"
    s.line(horn(),CALL,16,.56,pan=-.3,bus="far",rel=.5,stem="mel");run(8,P[:8],.44);paws(8,8,.44);bed(s,8,P[:8],.24,w3,cbp())
    run(16,P[8:],.46,True);paws(16,8,.46);bed(s,16,P[8:],.28,w3,cbp());s.line(hsoft(),"r:.0 G4:1 D4:.667 G4:.333 Bb4:1.6 r:.4 A4:.667 F4:.333 A4:1 D4:1.6 r:.4 Bb4:1 G4:.667 Eb4:.333 G4:1.6 r:.4 E4:.667 G4:.333 Bb4:1 A4:1.7 r:.3".replace("r:.0 ",""),32,.52,pan=-.3,bus="far",rel=.5,stem="mel")
    # the gate opens: strings carry it on, trombones growl
    T="F4:1.667 Eb4:.333 D4:1 Bb3:1 C4:1.667 D4:.333 C4:1 A3:1 Bb3:1.667 C4:.333 D4:1 G4:1 E4:1.667 F4:.333 E4:1 C#4:1 F4:1.667 G4:.333 F4:1 D4:1 E4:1.667 F4:.333 G4:1 C5:1 Bb4:1.667 A4:.333 G4:1 Eb4:1 C#4:1 E4:1 A4:1.8 r:.2"
    run(24,Q,.50,True);paws(24,16,.52);bed(s,24,Q,.28,w3,cbp());s.line(vn(),up(T,12),48,.54,pan=-.2,rel=.25,players=2,stem="mel",attack=.04);s.line(va(),T,48,.44,pan=.3,rel=.25,stem="mel",attack=.04)
    for i in range(0,16,2):s.note(tbn(),Q[i].split("+")[1],48+i*2,3.5,.40,.4,"far",rel=.4);s.note(tuba(),Q[i].split("+")[0] if midi(Q[i].split("+")[0])>=36 else midi(Q[i].split("+")[0]),48+i*2,3.5,.34,.15,"far",rel=.4,stem="bass")
    h(c2,48,.26,.3,"far",align=.93)
    # something sits still and watches: only skin, low bows trembling and two notes on a horn
    for i in range(12):
        b=(40+i)*2;h(mal["pp_1"],b,.46,0,"far",stem="drums");h(skin[i%3],b+1+2*t,.34,.2,"far",stem="drums")
        if i%2:[h(fr[q%2],b+1+q*t,.24,.4,"far",stem="drums") for q in range(3)]
    for i,(a,b) in enumerate((("D3","A3"),("Eb3","Bb3"),("D3","Ab3"))):
        s.note(vctr(),a,80+i*8,7.8,.34,-.3,"far",rel=.8,shape=.45);s.note(vctr(),b,80+i*8,7.8,.28,.25,"far",rel=.8,shape=.45);s.note(cbp(),("D2","Eb2","D2")[i],80+i*8,7.8,.34,.1,"mid",rel=.8,stem="bass")
    s.line(hmute(),"r:2 A4:.667 A4:.333 Bb4:3 r:4 G4:.667 G4:.333 Ab4:3 r:4 F4:.667 F4:.333 E4:3.4 r:1.6",82,.44,pan=-.45,bus="far",rel=.7,stem="mel")
    for b in(86,94,102):s.note(vtr(),"A5",b,1.7,.20,.45,"far",rel=.3,shape=.5)
    # and off again
    run(52,P,.52,True);paws(52,16,.54);bed(s,52,P,.30,w3,cbp());s.line(horn(),CALL,104,.64,pan=-.25,bus="mid",rel=.4,players=2,stem="mel");h(c2,104,.28,-.3,"far",align=.93)
    s.line(horn(),"G4:1 D4:.667 G4:.333 Bb4:1.6 r:.4 A4:.667 F4:.333 A4:1 D4:1.6 r:.4 Bb4:1 G4:.667 Eb4:.333 G4:1.6 r:.4 E4:.667 G4:.333 Bb4:1 A4:1.7 r:.3",120,.60,pan=-.25,bus="mid",rel=.4,players=2,stem="mel")
    s.line(vn(),"A5:4 F5:4 G5:4 F5:4 D5:4 F5:4 G5:4 E5:3.7 r:.3",104,.34,pan=.3,rel=.5)
    run(68,[Dm]*4,.42);paws(68,3,.40);bed(s,68,[Dm]*4,.22,w3,cbp());s.line(hsoft(),"A4:.667 A4:.333 D4:3",138,.36,pan=-.5,bus="far",rel=.9)
    close(s,"castle-room-2",-17.9,2.3,wet=dict(near=.16,mid=.26,far=.5),squeeze=2.6)

def doors(): # The Castle, the doors: "Two at the door". Two giants, one on each side: every step on the left is answered on the right.
    s=new(76,36,seed=7);h=s.hit
    Cm="C2+C3+G3+Eb4";Ab="Ab2+C3+Ab3+Eb4";Fm="F2+C3+Ab3+C4";G_="G2+D3+G3+B3";Db="Db2+Db3+Ab3+F4";Eb="Eb2+Bb2+G3+Eb4";Bb="Bb2+D3+F3+Bb3"
    P=[Cm,Cm,Db,Cm,Fm,Fm,Db,G_];Q=[Eb,Bb,Ab,Eb,Fm,Cm,Db,G_]
    def tread(bar,n,v,H): # left foot, right foot
        for i in range(n):
            b=(bar+i)*4;k=dict(bus="far",stem="drums");r=midi(H[i%len(H)].split("+")[0]);f=r if 41<=r else r+12
            h(mal["f_1"],b,v*1.15,-.55,**k);h(bass[0],b,v*.8,-.35,**k);timp(s,min(f,55),b,v*.8,0,-.5)
            h(mal["f_1"],b+2,v*1.05,.55,speed=.94,**k);h(bass[1],b+2,v*.75,.35,**k);timp(s,min(f,55),b+2,v*.66,1,.5)
            if i%2:h(skin[0],b+1.5,v*.55,-.5,**k);h(skin[1],b+3.5,v*.6,.5,**k)
            if i%4==3:[h(fr[q%4],b+3+q/4,v*(.4+.1*q),(-.5,.5)[q%2],**k) for q in range(4)]
    def grind(bar,H,v):
        for i,c in enumerate(H):
            r,a,b_,d=c.split("+")
            for q,(n,w) in enumerate(((a,1),(a,.5),(b_,.6),(a,.5),(a,.85),(b_,.5),(d,.62),(b_,.5))):s.note(vcs(),n,(bar+i)*4+q/2,.5,v*w,-.4 if q<4 else .1,"mid",hold=False,ring=1,stem="ost")
    w3=[(vcp(),-.3),(vap(),.3),(vap(),.05)]
    T="C3:2.5 Eb3:.5 G3:1 Ab3:2 G3:1.6 r:.4 Db3:2.5 F3:.5 Ab3:1 G3:3.4 r:.6 F3:2 Ab3:1 C4:1 C4:2 Bb3:1 Ab3:1 F3:2 Db3:1.6 r:.4 D3:2 B2:1.6 r:.4"
    tread(0,4,.42,[Cm,Cm,Db,Cm]);bed(s,0,[Cm,Cm,Db,Cm],.24,w3,cbp());s.note(bell(),"C4",0,4,.38,.3,"far",hold=False,bright=2600);s.note(bell(),"G4",8,4,.28,-.3,"far",hold=False,bright=2600)
    tread(4,8,.46,P);grind(4,P,.42);bed(s,4,P,.26,w3,cbp());s.line(tbn(),T,16,.54,pan=-.35,bus="mid",rel=.4,stem="mel");s.line(tuba(),"r:4 C3:2 r:2 r:4 C3:2 r:2 r:4 F2:2 r:2 r:4 G2:2 r:2",16,.40,pan=.45,bus="far",rel=.4,stem="bass")
    # the other one takes the tune, the first one answers
    tread(12,8,.50,P);grind(12,P,.46);bed(s,12,P,.28,w3,cbp());s.line(horn(),T,48,.60,pan=.4,bus="mid",rel=.4,players=2,stem="mel");s.line(tbn(),"r:3 G3:1 C3:3 r:4 G3:1 C3:3 r:4 C4:1 F3:3 r:4 Ab3:1 G3:3 r:1".replace("r:3 G3:1 C3:3 r:4 G3:1 C3:3 r:4 C4:1 F3:3 r:4 Ab3:1 G3:3 r:1","r:3 G3:1 C3:3 r:4 G3:1 C3:3 r:4 C4:1 F3:3 r:4 Ab3:1 G3:3"),48,.38,pan=-.5,bus="far",rel=.4)
    h(c4,48,.28,.3,"far",align=.93)
    # between them, for a moment, the way is clear
    U="G4:3 F4:.5 Eb4:.5 D4:2 F4:1 Bb3:1 C4:2.5 D4:.5 Eb4:1 G4:3 r:1 Ab4:2 G4:1 F4:1 Eb4:2 G4:1 C4:1 F4:2 Ab4:2 G4:1.5 F4:.5 D4:1.6 r:.4"
    bed(s,20,Q,.34,[(vcp(),-.3),(vap(),.3),(vnp(),.05)],cbp());s.line(vn(),U,80,.50,pan=-.15,rel=.45,stem="mel",attack=.07,players=2)
    for i in range(8):
        n=Q[i].split("+");h(mal["pp_1"],(20+i)*4,.40,-.5 if i%2==0 else .5,"far",stem="drums")
        for q,k in((0,1),(1,2),(2,3),(3,2)):s.note(harp(),n[k],(20+i)*4+q,2,.32,-.25,"mid",hold=False,ring=3)
    tread(28,8,.56,P);grind(28,P,.50);bed(s,28,P,.30,w3,cbp());s.line(tbn(),T,112,.58,pan=-.45,bus="mid",rel=.4,stem="mel");s.line(horn(),T,112,.58,pan=.4,bus="mid",rel=.4,stem="mel",players=2);s.line(va(),up(T,12),112,.36,pan=.05,rel=.4,players=2)
    s.line(vnp(),"Eb5:8 F5:4 Eb5:4 F5:8 F5:4 D5:3.5 r:.5",112,.32,pan=.2,rel=.8);h(c4,112,.32,-.3,"far",align=.93);h(gong,112,.32,.1,"far")
    close(s,"castle-room-3",-18.3,3.1,.85,squeeze=2.6)

ICE=["E2+B2+G3+F#4","C2+C3+G3+E4","A2+E3+A3+C4","B2+F#3+A3+E4","E2+B2+G3+B3","G2+D3+G3+B3","A2+E3+C4+E4","B2+F#3+A3+D#4"]
LAMP="B4:3 A4:1 G4:2 F#4:1 E4:1 E4:3 G4:1 F#4:3.4 r:.6 E4:2 F#4:1 G4:1 B4:3 D5:1 C5:2 A4:1 E4:1 F#4:3.4 r:.6"
def ice(): # The Gate, before anything moves: "The frozen field". Glass, breath, and a tune that stops to listen.
    s=new(60,24,seed=11);h=s.hit
    for k,v in((0,.26),(8,.30),(16,.26)):
        bed(s,k,ICE,v,[(vap(),-.25),(vap(),.3),(vnp(),.05)],cbp(),rel=1.8,shape=.45)
        for i,c in enumerate(ICE):
            n=c.split("+");s.note(glass(),midi(n[3])+(12 if i%2 else 0),(k+i)*4+.5,3.4,.24,(-.5,.5)[i%2],"far",rel=1.6,shape=.5)
            for q,j in((0,1),(1.5,2),(2.5,3)) if i%2==0 else ((0,2),(1,3),(3,1)):s.note(harp(),midi(n[j])+12,(k+i)*4+q,2,.30,-.3,"mid",hold=False,ring=4)
    s.line(fl(),LAMP,32,.55,pan=.1,rel=.6,stem="mel",attack=.08)
    s.line(hmute(),"B3:3 A3:1 G3:4 r:8 E3:2 F#3:1 G3:1 B3:4 r:8",64,.46,pan=-.4,bus="far",rel=1.,stem="mel");s.line(bowed(),"r:8 E5:7 r:9 F#5:7 r:1",64,.20,pan=.45,bus="far",rel=2)
    for b,n in((6,"B5"),(14,"F#5"),(22,"G5"),(30,"D#6"),(70,"B5"),(86,"E6")):s.note(glock(),n,b,2,.18,.5,"far",hold=False,ring=4)
    for b in(12,28,60,92):h(mal["pp_1"],b,.26,-.2,"far",stem="drums")
    close(s,"gate-1",-20.2,3.8,1.05,wet=dict(near=.25,mid=.42,far=.75),squeeze=1.8)
def bones(): # The Gate, the dead get up: "Bones". The same chords, walking now, with wood that rattles like bones.
    s=new(100,40,seed=13);h=s.hit;H=ICE
    def rattle(bar,H,v,full=True):
        for i,c in enumerate(H):
            n=c.split("+");R=(1,3,2,3,1,2,3,2)
            for q in range(8):
                if not full and q in(1,5,6):continue
                s.note(mar(),midi(n[R[q]])+(12 if q%2 else 0),(bar+i)*4+q/2,.5,v*(1 if q%4==0 else .62),.35,"mid",hold=False,ring=.8,bright=5000,stem="ost")
            for q in(.75,2.75,3.25):h(fr[int(q*4)%4],(bar+i)*4+q,v*.5,.5,"far",speed=1.5,stem="drums")
    def walk(bar,H,v): # they walk: down, drag
        for i,c in enumerate(H):
            r=c.split("+")[0];m=midi(r);m=m+12 if m<40 else m
            for q,a in((0,1),(1,.5),(2,.85),(3,.5),(3.5,.45)):s.note(vcs(),m if q!=3 else m+1,(bar+i)*4+q,.5,v*a,-.35,"mid",hold=False,ring=1.1,stem="ost")
            h(mal["mf_1"],(bar+i)*4,v*.95,-.1,"far",stem="drums");h(skin[i%3],(bar+i)*4+2,v*.75,.15,"far",stem="drums")
    w3=[(vap(),-.25),(vap(),.3),(vap(),.05)]
    rattle(0,H,.40,False);walk(0,H,.44);bed(s,0,H,.20,w3,cbp())
    for k in(8,):rattle(k,H,.42);walk(k,H,.48);bed(s,k,H,.24,w3,cbp());s.line(cl(),up(LAMP,-12),32,.50,pan=.05,rel=.3,stem="mel",attack=.04);s.line(bsn(),up(LAMP,-24).replace("B2","B2"),32,.34,pan=-.2,rel=.3)
    X=["C2+C3+G3+Eb4","C2+C3+G3+Eb4","B2+F#3+A3+D#4","B2+F#3+A3+D#4","A2+E3+C4+E4","F2+C3+A3+F4","F#2+C3+A3+E4","B2+F#3+A3+D#4"]
    rattle(16,X,.44);walk(16,X,.52);bed(s,16,X,.30,w3,cbp());s.line(tbn(),"C3:3 Eb3:1 D3:2 C3:2 B2:3 D#3:1 F#3:4 A2:2 C3:1 E3:1 F3:3 E3:1 E3:2 C3:2 B2:3.6 r:.4",64,.57,pan=-.35,bus="far",rel=.4,stem="mel");s.line(vtr(),"G5:8 F#5:8 E5:4 F5:4 E5:4 D#5:3.6 r:.4",64,.24,pan=.35,bus="far",rel=.6)
    rattle(24,H,.46);walk(24,H,.54);bed(s,24,H,.30,w3,cbp());s.line(vn(),LAMP,96,.58,pan=-.2,rel=.3,stem="mel",players=2,attack=.04);s.line(va(),up(LAMP,-12),96,.40,pan=.3,rel=.3,players=2,attack=.04);h(c4,96,.26,.3,"far",align=.93)
    rattle(32,H,.42,False);walk(32,H,.46);bed(s,32,H,.22,w3,cbp());s.line(hmute(),"r:4 G3:3 A3:1 E3:3.5 r:4.5 r:4 B3:2 A3:2 E3:3.5 r:.5 r:4",128,.48,pan=-.45,bus="far",rel=.7,stem="mel")
    close(s,"gate-2",-18.4,2.8,squeeze=2.4)
def lamps(): # The Gate, both lamps lit: "Hold the light". The field's own tune at last with everybody in it, over the same march.
    s=new(108,40,seed=17);h=s.hit;MJ=["E2+B2+G3+E4","C2+C3+G3+E4","G2+D3+G3+B3","D2+D3+A3+F#4","E2+B2+G3+B3","G2+D3+B3+D4","C2+C3+G3+E4","D2+D3+A3+F#4"];BR=["C2+C3+G3+E4","D2+D3+A3+F#4","B2+D3+F#3+B3","E2+E3+G3+B3","C2+C3+G3+E4","A2+E3+A3+C4","B2+F#3+A3+E4","B2+F#3+A3+D#4"]
    def drive(bar,H,v,hi=True):
        for i,c in enumerate(H):
            r,a,b,d=c.split("+");r=midi(r);r=r+12 if r<40 else r
            for q in range(8):
                s.note(vcs(),(r,a,r,a,r,b,a,b)[q],(bar+i)*4+q/2,.5,v*(1,.5,.62,.5,.85,.5,.66,.55)[q],-.38,"mid",hold=False,ring=.9,stem="ost")
                if hi and q%2==0:s.note(vas(),(b,d)[q//2%2],(bar+i)*4+q/2,.5,v*.6,.36,"mid",hold=False,ring=.9,stem="ost")
            k=dict(bus="far",stem="drums");h(mal["mf_1"],(bar+i)*4,v*1.05,-.1,**k);h(bass[i%2],(bar+i)*4,v*.7,0,**k);h(skin[i%3],(bar+i)*4+1.5,v*.6,.2,**k);h(mal["mf_1"],(bar+i)*4+2.5,v*.7,.1,**k);h(fr[2],(bar+i)*4+3,v*.6,.3,**k);h(fr[3],(bar+i)*4+3.5,v*.5,.35,**k)
    w3=[(vcp(),-.3),(vap(),.3),(vnp(),.05)];T="B4:3 A4:1 G4:2 F#4:1 E4:1 D4:3 G4:1 F#4:3.4 r:.6 E4:2 F#4:1 G4:1 B4:3 D5:1 C5:2 B4:1 G4:1 A4:3.4 r:.6"
    drive(0,MJ,.44,False);bed(s,0,MJ,.26,w3,cbp());s.line(hsoft(),"r:4 E4:1 G4:1 B4:2 r:8 r:4 D4:1 G4:1 B4:2 r:8".replace("r:8 r:4 D4","r:12 D4").replace("B4:2 r:8","B4:2 r:8"),0,.42,pan=-.35,bus="far",rel=.6)
    drive(8,MJ,.48);bed(s,8,MJ,.30,w3,cbp());s.line(horn(),up(T,-12),32,.58,pan=-.28,rel=.35,players=2,stem="mel")
    U="E5:3 D5:1 A4:2 D5:1 F#5:1 F#5:2 D5:1 B4:1 G4:3 r:1 E5:2 G5:2 E5:2 C5:1 A4:1 B4:2 A4:1 F#4:1 F#4:2 B4:1.6 r:.4"
    drive(16,BR,.50);bed(s,16,BR,.32,w3,cbp());s.line(vn(),U,64,.52,pan=-.2,rel=.3,stem="mel",players=2,attack=.04)
    drive(24,MJ,.54);bed(s,24,MJ,.34,w3,cbp());s.line(horn(),up(T,-12),96,.66,pan=-.28,rel=.35,players=3,stem="mel");s.line(vn(),T,96,.52,pan=.15,rel=.3,players=2,stem="mel",attack=.04);h(c4,96,.30,.3,"far",align=.93)
    for i in range(8):s.note(tbn(),MJ[i].split("+")[1],(24+i)*4,3.6,.38,.4,"far",rel=.4)
    for b,n in((96,"E5"),(104,"G5"),(112,"B5"),(120,"C6")):s.note(glock(),n,b,2,.26,.5,"far",hold=False,ring=4)
    drive(32,BR,.48,False);bed(s,32,BR,.28,w3,cbp());s.line(fl(),U,128,.44,pan=.15,rel=.4,stem="mel");s.line(hsoft(),"G3:4 A3:4 F#3:4 G3:4 G3:4 A3:4 A3:4 F#3:3.6 r:.4",128,.32,pan=-.35,bus="far",rel=.5)
    close(s,"gate-3",-17.9,2.5,squeeze=2.6)

def cells(): # The Escape, nobody has seen you: "Bare feet". Plucked bass on tiptoe, soft bars, a low flute holding its breath.
    s=new(80,32,seed=19);h=s.hit;F_="F#2+C#3+A3+E4";D="D2+D3+A3+F#4";Bm="B2+F#3+B3+D4";Cs="C#2+C#3+G#3+B3";E="E2+B2+G#3+B3";G="G2+D3+B3+D4"
    P=[F_,F_,D,D,Bm,Bm,Cs,Cs];Q=[G,G,F_,F_,E,D,Cs,Cs]
    def toe(bar,H,v,mel=True):
        for i,c in enumerate(H):
            r,a,b,d=c.split("+");m=midi(r)
            for q,n,w in((0,m,1),(1,midi(a),.6),(2.5,m,.7),(3,m+1 if i%4==3 else midi(a),.62)):s.note(cbz(),n,(bar+i)*4+q,1,v*w,-.05,"near",hold=False,ring=1.6,stem="ost")
            for q,n in((.5,b),(1.5,d)) if i%2==0 else ((2,d),(3.5,b)):s.note(vib(),n,(bar+i)*4+q,1,v*.62,.35,"mid",hold=False,ring=2.6,late=.01)
            h(fr[i%2],(bar+i)*4+3.5,v*.32,-.5,"far",stem="drums")
    w2=[(vap(),.3),(vap(),-.25),(vap(),.1)]
    T="r:1 F#4:1 A4:.5 G#4:.5 F#4:1 C#4:2.6 r:1.4 r:1 F#4:1 A4:.5 B4:.5 A4:1 F#4:2.6 r:1.4 r:1 D4:1 F#4:.5 E4:.5 D4:1 B3:2.6 r:1.4 r:1 G#4:1 F#4:.5 E4:.5 D4:1 C#4:2.6 r:1.4"
    toe(0,P,.50);bed(s,0,P,.16,w2)
    toe(8,P,.50);bed(s,8,P,.19,w2);s.line(fl(),T,32,.44,pan=.1,rel=.35,stem="mel",attack=.05)
    toe(16,Q,.48);bed(s,16,Q,.26,[(vcp(),-.3),(vap(),.3),(vnp(),.05)]);s.line(cl(),"B3:3 D4:1 G4:3 F#4:.6 r:.4 E4:2 C#4:1 A3:1 F#3:3 r:1 E4:3 B3:1 D4:2 F#4:2 E4:2 D4:1 B3:1 G#3:3 r:1",64,.46,pan=-.1,rel=.4,stem="mel",attack=.05)
    for b,n in((71,"D5"),(79,"A5"),(87,"E5"),(95,"G#5")):s.note(harp(),n,b,2,.30,.4,"far",hold=False,ring=3)
    toe(24,P,.48);bed(s,24,P,.20,w2);s.line(pz(),up(T,-12),96,.64,pan=-.3,hold=False,ring=2,stem="mel");s.line(bowed(),"r:8 A5:6 r:2 D5:6 r:2 G#5:6 r:2",96,.14,pan=.5,bus="far",rel=1.6)
    for b in(30,62,94,126):h(mal["pp_1"],b,.28,.4,"far",stem="drums") # a door, somewhere below
    close(s,"escape-1",-20.2,2.6,.85,squeeze=1.9)
def seen(): # The Escape, a guard is after you: "He's seen you". The same steps, running.
    s=new(144,64,seed=23);h=s.hit;F_="F#2+C#3+A3+F#4";D="D2+D3+A3+F#4";Bm="B2+F#3+B3+D4";Cs="C#2+C#3+G#3+F4";G="G2+D3+B3+D4";E="E2+B2+G#3+E4"
    P=[F_]*4+[D]*4+[Bm]*4+[Cs]*4;Q=[G]*4+[F_]*4+[E]*2+[D]*2+[Cs]*4
    def run(bar,H,v,hi=True):
        for i,c in enumerate(H):
            r,a,b,d=c.split("+");r=midi(r);r=r+12 if r<40 else r
            for q in range(8):
                s.note(vcs(),(r,r,a,r,r,a,r,r+1 if i%4==3 else a)[q],(bar+i)*4+q/2,.5,v*(1,.45,.7,.45,.9,.5,.7,.6)[q],-.38,"mid",hold=False,ring=.7,stem="ost")
                if hi and q in(2,5,7):s.note(vas(),(b,d)[q%2],(bar+i)*4+q/2,.5,v*.66,.36,"mid",hold=False,ring=.7,stem="ost")
            k=dict(bus="far",stem="drums");h(mal["mf_1"],(bar+i)*4,v,-.1,**k);h(skin[i%3],(bar+i)*4+1.5,v*.62,.2,**k);h(fro[i%2],(bar+i)*4+2,v*.7,.05,**k);h(fr[2+i%2],(bar+i)*4+3,v*.6,.3,**k)
            if i%8==7:[h(sn[q>3],(bar+i)*4+2+q/4,v*(.34+.05*q),.35,**k) for q in range(8)]
    w3=[(vap(),.3),(vap(),-.2),(vnp(),.05)]
    T="F#4:2 A4:1 G#4:1 F#4:2 C#4:1.6 r:.4 F#4:2 A4:1 B4:1 C#5:3.5 r:.5 D5:2 C#5:1 A4:1 F#4:2 A4:1.6 r:.4 B4:2 A4:1 F#4:1 A4:3.5 r:.5 F#4:2 D4:1 E4:1 F#4:2 B4:1.6 r:.4 A4:2 F#4:1 E4:1 D4:3.5 r:.5 E#4:2 G#4:1 B4:1 G#4:2 F4:1.6 r:.4 C#5:2 B4:1 G#4:1 F4:3.5 r:.5".replace("E#4","F4")
    run(0,P,.44);bed(s,0,P,.22,w3,cbp());s.line(hmute(),"r:12 C#4:.5 C#4:.5 C#4:2.5 r:.5 r:12 D4:.5 D4:.5 D4:2.5 r:.5 r:12 D4:.5 D4:.5 D4:2.5 r:.5 r:12 C#4:.5 C#4:.5 F4:2.5 r:.5",0,.46,pan=-.45,bus="far",rel=.4)
    run(16,P,.48);bed(s,16,P,.26,w3,cbp());s.line(va(),T,64,.54,pan=.1,rel=.2,players=2,stem="mel",attack=.03)
    U="D5:4 B4:2 D5:2 G5:4 F#5:2 D5:2 C#5:4 A4:2 F#4:2 A4:7 r:1 B4:4 E5:3 D5:1 D5:4 A4:4 G#4:2 B4:2 D5:2 F5:2 C#5:7 r:1".replace("D5:4 A4:4 G#4:2","F#5:4 D5:4 G#4:2")
    run(32,Q,.50);bed(s,32,Q,.32,w3,cbp());s.line(vn(),U,128,.52,pan=-.2,rel=.3,players=2,stem="mel",attack=.03)
    for i in range(0,16,4):s.note(tbn(),Q[i].split("+")[1],128+i*4,7,.38,.4,"far",rel=.4);s.note(tbn(),Q[i+2].split("+")[1],136+i*4,7,.38,.4,"far",rel=.4)
    run(48,P,.52);bed(s,48,P,.30,w3,cbp());s.line(vn(),up(T,12),192,.46,pan=-.2,rel=.2,players=2,stem="mel",attack=.03);s.line(horn(),up(T,-12),192,.50,pan=.3,bus="far",rel=.25,stem="mel",players=2);h(c2,192,.28,.3,"far",align=.93)
    close(s,"escape-2",-17.8,2.0,.9,wet=dict(near=.14,mid=.24,far=.45),squeeze=2.6)
ALL=dict(locks=locks,court=court,doors=doors,ice=ice,bones=bones,lamps=lamps,cells=cells,seen=seen)
if __name__=="__main__":
    for k in sys.argv[1:]:ALL[k]()
