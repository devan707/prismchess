# Reads a score without playing it: phrase lengths, and tune notes that rub against the chord under them for a long time.
import engine,sys,runpy
from engine import *
NM="C C# D Eb E F F# G Ab A Bb B".split();n=lambda m:NM[int(m)%12]+str(int(m)//12-1)
L=[];lines=[]
def note(s,inst,m,beat,beats,vel=.5,pan=0,bus="mid",hold=True,**k):
    m=(midi(m) if isinstance(m,str) else int(m))+12*k.get("oct",0);r=k.get("ring",{"harp":2.4,"chime":2.5,"vib":2.5,"kenya":1,"mar":.7}.get(inst.key,.7));L.append((beat,beat+(beats if hold else min(r,max(beats,r))),m,inst.key,vel,k.get("stem")))
engine.Score.note=note;engine.Score.hit=lambda *a,**k:None
_l=engine.Score.line
def line(s,inst,seq,beat,*a,**k):lines.append((beat,sum(d for _,d in parse(seq)),inst.key));return _l(s,inst,seq,beat,*a,**k)
engine.Score.line=line
for f,bar in(a.split(":") for a in sys.argv[1:]):
    L.clear();lines.clear();g=runpy.run_path(f+".py",run_name="dry");bar=int(bar);print("\n"+f,"odd phrase lengths:",[(b,round(t,2),k) for b,t,k in lines if abs(t/bar-round(t/bar))>.01])
    L.sort(key=lambda q:q[:3]);o={}
    for x in range(len(L)):
        for y in range(x+1,len(L)):
            if L[y][0]>=L[x][1]:break
            ov=min(L[x][1],L[y][1])-L[y][0];d=abs(L[x][2]-L[y][2])
            if d in(1,13,25) and ov>=1 and min(L[x][4],L[y][4])>.19:
                a,b=sorted((L[x],L[y]),key=lambda q:q[2]);o.setdefault((L[y][0],n(a[2])+"/"+n(b[2])),[]).append(f"{a[3]}/{b[3]} {ov:.1f}")
    print(len(o),"; ".join(f"[{int(b//bar)}.{b%bar:g}] {p} {','.join(v[:3])}" for (b,p),v in o.items())[:4200])
