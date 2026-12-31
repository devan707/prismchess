# The orchestra: plays written notes with the recorded instruments listed in README.md (all CC0), puts them in a hall and masters the result.
import numpy as np,json,os,re,subprocess,zlib,warnings
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d,uniform_filter1d as avg
from scipy.signal import fftconvolve,butter,sosfilt,sosfiltfilt
warnings.filterwarnings("ignore")
SR=44100
import tune
from tune import A,B,S,load,SETS
SCAN=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"scan.json")))
PC={"C":0,"D":2,"E":4,"F":5,"G":7,"A":9,"B":11}
def midi(n):
    m=re.fullmatch(r"([A-G])([#b]*)(-?\d)",n);return 12*(int(m[3])+1)+PC[m[1]]+m[2].count("#")-m[2].count("b") # C4 is middle C here
def hz(m):return 440*2**((m-69)/12)
CACHE={}
def prep(p,name=None,wide=60): # one recording: trimmed to where it starts, levelled, and how far out of tune it is
    if p in CACHE:return CACHE[p]
    r,x=load(p)
    if r!=SR:
        n=int(len(x)*SR/r);q=np.arange(n)*r/SR;x=np.stack([np.interp(q,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    y=x.mean(1);w=int(.01*SR);e=np.sqrt(np.maximum(avg(y*y,w),0));pk=e.max();st=max(0,int(np.argmax(e>pk*.03))-int(.006*SR));x=x[st:];e=e[st:]
    W=int(.05*SR);lv=np.sqrt(np.maximum(avg(x.mean(1)[:int(3*SR)]**2,W),0)).max()+1e-9
    end=len(e)-int(np.argmax(e[::-1]>pk*.012));x=x[:max(end,int(.3*SR))]/lv
    half=int(np.argmax(e>.5*e[:int(1.2*SR)].max()))/SR;cents=0.
    if name is not None:
        y=x.mean(1);seg=y[int(min(half+.1,.3)*SR):][:int(3.2*SR)];n=2**18;F=abs(np.fft.rfft(seg*np.hanning(len(seg)),n));f=np.arange(len(F))*SR/n;num=den=0
        for h in range(1,7):
            f0=hz(name)*h
            if f0>9000:break
            a,b=np.searchsorted(f,(f0*2**(-wide/1200),f0*2**(wide/1200)));P=F[a:b]**2;P=P*(P>.02*P.max());v=P.max();g_=float((P*1200*np.log2(f[a:b]/f0)).sum()/P.sum())
            if h==1 or v>.02*(F.max()**2):num+=v*g_;den+=v
        cents=num/den if den else 0
    CACHE[p]=(x,cents,half);return CACHE[p]
class Inst:
    def __init__(s,key,layer=None,wide=60):
        s.key=key;up=0 if key=="harp" else 1;s.notes={}
        for k,p,name,*_ in SCAN:
            if k!=key or not name:continue
            b=os.path.basename(p);pk=_[2]
            if layer and not re.search(layer,b):continue
            if pk<.012:continue
            s.notes.setdefault(12*(name[1]+1+up)+name[0],[]).append(p)
        s.wide=wide;s.turn={};s.keys=np.array(sorted(s.notes))
    def pick(s,m,shift=0):
        o=np.argsort(abs(s.keys-m)+.01*(s.keys<m));k=int(s.keys[o[min(shift,len(o)-1)]]);L=s.notes[k];i=s.turn.get(k,0);s.turn[k]=i+1;return k,L[i%len(L)]
    def raw(s,m,shift=0,det=0.):
        k,p=s.pick(m,shift);x,c,h=prep(p,k,s.wide);return x,2**((m-k+(det-c)/100)/12),h
def play(x,ratio,sec,rel,loop): # reads a recording at another speed; a long note goes round the steady middle of it
    n=int((sec+rel)*SR);q=np.arange(n)*ratio;L=len(x)
    if loop and q[-1]>L-int(.25*SR):
        a=int(L*.35);b=int(L*.82);X=int(min(.6*SR,(b-a)*.4));y=[x[:b-X]];mid=x[a:b].copy();f=np.linspace(0,1,X)[:,None];cross=x[b-X:b]*np.cos(f*np.pi/2)+x[a:a+X]*np.sin(f*np.pi/2)
        while sum(map(len,y))<q[-1]+10:y+=[cross,x[a+X:b-X]]
        x=np.concatenate(y);L=len(x)
    q=q[(q<L-3)]+1;i=q.astype(int);f=(q-i)[:,None];a,b_,c_,d=x[np.maximum(i-1,0)],x[i],x[i+1],x[np.minimum(i+2,L-1)] # smooth curve through four points
    return b_+.5*f*(c_-a+f*(2*a-5*b_+4*c_-d+f*(3*(b_-c_)+d-a)))
class Clock: # beats to seconds; marks=[(beat,bpm),...], speed glides between them
    def __init__(s,marks,beats):
        g=np.arange(0,beats+64,1/64);b=np.interp(g,[m[0] for m in marks],[m[1] for m in marks]);s.g=g;s.t=np.concatenate([[0],np.cumsum(60/b[:-1]/64)])
    def __call__(s,b):return float(np.interp(b,s.g,s.t))
BUSES=("near","mid","far")
class Score:
    def __init__(s,clock,beats,tail=4,seed=1,lead=.35):
        s.c=clock;s.lead=lead;s.n=int((clock(beats)+tail+lead)*SR);s.bus={b:np.zeros((s.n,2)) for b in BUSES};s.rng=np.random.default_rng(seed);s.stem={};s.log=[]
    def put(s,x,t,vol=1,pan=0,bus="mid",width=1.,stem=None):
        i=int((t+s.lead)*SR);j=max(0,-i);i=max(0,i);x=x[j:j+s.n-i]
        if not len(x):return
        m=x.mean(1,keepdims=True);x=m+(x-m)*width;g=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*2**.5;x=x*g*vol;s.bus[bus][i:i+len(x)]+=x
        if stem:
            e=s.stem.setdefault(stem,np.zeros(s.n));e[i:i+len(x)]+=x.mean(1)
    def note(s,inst,m,beat,beats,vel=.5,pan=0,bus="mid",hold=True,rel=.35,players=1,bright=None,shape=.18,late=0,attack=None,ring=8.,width=.7,spread=.012,oct=0,stem=None):
        if isinstance(m,str):m=midi(m)
        m+=12*oct;s.log.append((beat,beats,m,inst.key,vel,hold));t0=s.c(beat);sec=max(.05,s.c(beat+beats)-t0);r=s.rng
        for k in range(players):
            x,ra,h=inst.raw(m,k if players>1 else 0,(r.uniform(-7,7) if players>1 else r.uniform(-2,2)))
            if hold:y=play(x,ra,sec+min(h,.22),rel,True)
            else:y=play(x,ra,min(len(x)/ra/SR,ring),0,False)
            n=len(y);t=np.arange(n)/SR
            if hold:
                L=sec+min(h,.22);e=np.where(t<L,1,np.cos(np.clip((t-L)/rel,0,1)*np.pi/2)**2)*(1-shape+shape*np.sin(np.pi*np.clip(t/(L+rel*.5),0,1))*2)
            else:e=np.ones(n);z=min(n,int((.03 if n<ring*SR-9 else 2.5)*SR));e[-z:]*=np.linspace(1,0,z)
            if attack:e*=np.sin(np.clip(t/attack,0,1)*np.pi/2)**2
            y=y*e[:,None];v=vel*r.uniform(.94,1.06)
            if bright:y=sosfilt(butter(1,min(18000,bright*(.6+.8*vel)),fs=SR,output="sos"),y,axis=0)
            s.put(y,t0-min(h,.22)*(1 if hold else 0)+late+r.normal(0,spread),v*v*1.6*.12/players**.5,np.clip(pan+(r.uniform(-.15,.15) if players>1 else 0),-1,1),bus,width,stem)
    def line(s,inst,seq,beat,vel=.5,arc=(.86,1.1,.84),**k): # "D4:1.5 r:1 A4:2" with a phrase that leans in and lets go
        T=parse(seq);tot=sum(d for _,d in T);b=beat
        for n,d in T:
            if n!="r":
                v=vel*np.interp((b-beat)/tot,(0,.55,1),arc)
                for q in n.split("+"):s.note(inst,q,b,d,v,**k)
            b+=d
        return b
    def hit(s,p,beat,vel=.5,pan=0,bus="mid",speed=1.,bright=None,maxs=None,late=0,width=.7,spread=.007,stem=None,align=None):
        x,_,h=prep(p);y=play(x,speed*s.rng.uniform(.985,1.015),len(x)/speed/SR if not maxs else maxs,0,False);z=min(len(y),int((.03 if not maxs else maxs*.5)*SR));y=y.copy();y[-z:]*=np.cos(np.linspace(0,np.pi/2,z))[:,None]**2
        if bright:y=sosfilt(butter(1,min(18000,bright*(.6+.8*vel)),fs=SR,output="sos"),y,axis=0)
        t=s.c(beat)-(0 if align is None else align*len(y)/SR);s.put(y,t+late+s.rng.normal(0,spread),vel**2*1.6*.12*s.rng.uniform(.93,1.07),pan,bus,width,stem)
    def mix(s,hall=2.4,dark=1.,wet=dict(near=.16,mid=.30,far=.62),dry=dict(near=1,mid=.92,far=.55),level=.30):
        IR=hallir(hall,dark,s.rng);out=sum(s.bus[b]*dry[b] for b in BUSES);send=sum(s.bus[b]*wet[b] for b in BUSES)
        rev=np.stack([fftconvolve(send[:,c],IR[:,c])[:s.n] for c in(0,1)],1);s.reverbed=rev*level/.30;return out+s.reverbed
def parse(seq):return [(a,float(b)) for a,b in(q.split(":") for q in seq.split())]
def hallir(rt,dark,rng): # a hall: a few first echoes off the walls, then a tail where the high part dies first
    n=int(rt*1.5*SR);t=np.arange(n)/SR;ir=np.zeros((n,2));F=np.fft.rfftfreq(n,1/SR);edges=[(0,200,1.15),(200,500,1.05),(500,1200,1.),(1200,2800,.78),(2800,6000,.5),(6000,20000,.28)]
    for c in(0,1):
        N=np.fft.rfft(rng.standard_normal(n))
        for lo,hi,q in edges:
            g=1/(1+(lo/np.maximum(F,1))**8)**.5/(1+(F/hi)**8)**.5 if lo else 1/(1+(F/hi)**8)**.5
            ir[:,c]+=np.fft.irfft(N*g,n)*np.exp(-6.9*t/(rt*(q if lo<1200 else q/dark)))
        ir[:,c]*=np.clip((t-.018)/.05,0,1)**.7;ir[:,c]/=np.sqrt((ir[:,c]**2).sum())
        for k in range(9):ir[int(rng.uniform(.011,.085)*SR),c]+=rng.choice((-1,1))*rng.uniform(.05,.17)
    ir=sosfilt(butter(1,110,"high",fs=SR,output="sos"),ir,axis=0);return ir
def shelf(x,pts): # tone curve: [(Hz,dB),...]
    n=len(x);F=np.fft.rfftfreq(n,1/SR);g=10**(np.interp(np.log10(np.maximum(F,10)),[np.log10(a) for a,_ in pts],[b for _,b in pts])/20);return np.stack([np.fft.irfft(np.fft.rfft(x[:,c])*g,n) for c in(0,1)],1)
def lufs(path):
    o=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",path,"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr;z=o[o.rindex("Integrated"):]
    g=lambda q:float(re.search(q+r":\s+(-?[\d.]+)",z)[1]);return dict(I=g("I"),LRA=g("LRA"),TP=g("Peak"))
def master(x,name,target=-23.0,squeeze=2.,thr=-3.,eq=None,kb=80,fadein=.02,fadeout=1.5,top=-3):
    x=shelf(x,eq or [(25,-24),(38,-6),(60,-1),(120,0),(2500,0),(6000,.5),(16000,0)])
    m=np.sqrt(np.maximum(avg((x**2).mean(1),int(.4*SR)),0))+1e-7;ref=np.sqrt((x**2).mean());over=np.maximum(0,20*np.log10(m/ref)-thr);g=10**(-over*(1-1/squeeze)/20);x=x*g[:,None] # loud places come down a little
    e=np.sqrt(np.maximum(avg((x**2).mean(1),4410),0));x=x[:min(len(x),int(np.nonzero(e>ref*10**(-34/20))[0][-1]+.5*SR))].copy() # no long silence before it comes round again
    x[:int(fadein*SR)]*=np.linspace(0,1,int(fadein*SR))[:,None];z=int(fadeout*SR);x[-z:]*=np.cos(np.linspace(0,np.pi/2,z))[:,None]**2
    x=x/abs(x).max()*.5
    for _ in range(5):
        wavfile.write(name+".wav",SR,(np.clip(x,-1,1)*32767).astype("<i2"));q=lufs(name+".wav");gain=10**((target-q["I"])/20);x=x*gain
        pk=abs(x).max();lim=10**(top/20)
        if pk>lim: # only the very tops, softly
            e=np.maximum(1,abs(x).max(1)/lim);w=int(.006*SR);e=avg(maximum_filter1d(e,2*w+1),2*w+1);x=x/e[:,None]
        if abs(q["I"]-target)<.1:break
    wavfile.write(name+".wav",SR,(np.clip(x+np.random.default_rng(0).uniform(-1,1,x.shape)/65536,-1,1)*32767).astype("<i2"))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",name+".wav","-map_metadata","-1","-codec:a","libmp3lame","-b:a",f"{kb}k",name+".mp3"],check=True)
    w=q["I"];q=lufs(name+".mp3");print("wav",w,os.path.basename(name),f"{len(x)/SR:.1f} s",q,f"{os.path.getsize(name+'.mp3')/1e6:.2f} MB");return x
def _save(s,p):
    import pickle;d={k:v.astype("f4") for k,v in s.stem.items()};d["all"]=sum(s.bus[b] for b in BUSES).mean(1).astype("f4");np.savez(p,**d);pickle.dump((s.log,[s.c(b) for b in range(0,400)]),open(p.replace("-stems.npz",".log"),"wb"))
Score.save=_save
NM12=["C","C#","D","Eb","E","F","F#","G","Ab","A","Bb","B"]
def up(seq,n):return " ".join(q if q[0]=="r" else "+".join(NM12[(midi(a)+n)%12]+str((midi(a)+n)//12-1) for a in q.split(":")[0].split("+"))+":"+q.split(":")[1] for q in seq.split()) # the same notes, n half steps higher
TIMP=[(1,41.5),(2,46.8),(3,49.5),(4,52.5),(5,54.5)]
def timp(s,n,beat,v,rr=1,pan=-.1): # a kettledrum tuned to the note
    m=midi(n) if isinstance(n,str) else n;k,p=min(TIMP,key=lambda q:abs(q[1]-m));f=sorted(__import__("glob").glob(B+f"Membranophones/Struck Membranophones/Timpani 1/Hit/Timpani{k}_Hit_v{2 if v<.45 else 3}_rr*"))
    s.hit(f[rr%len(f)],beat,v,pan,"far",speed=2**((m-p)/12),stem="drums")
def voices(s,beat,beats,notes,vel,insts,bus="far",**k):
    for n,(ins,p) in zip(notes.split("+"),insts):s.note(ins,n,beat,beats,vel,p,bus,**k)
