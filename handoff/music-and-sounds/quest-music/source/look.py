import pickle,sys,numpy as np
from check import rd,rms,db,phone,tone
from engine import *
NMS={"castle-room-1":"locks","castle-room-2":"court","castle-room-3":"doors","gate-1":"ice","gate-2":"bones","gate-3":"lamps","escape-1":"cells","escape-2":"seen"}
nm=lambda m:NM12[m%12]+str(m//12-1)
for k in sys.argv[1:]:
    x=rd(f"../out/{k}.mp3");y=x.mean(1);z=np.load(f"../out/{k}-stems.npz");m=sosfilt(phone,z["mel"].astype(float));o=sosfilt(phone,z["all"].astype(float)-z["mel"])
    print(f"\n{k} tone",tone(x),"\n loud/6s",[int(round(v)) for v in db(rms(y,6))],"\n tune-rest",[int(round(a-b)) if a>-62 else "-" for a,b in zip(db(rms(m,6)),db(rms(o,6)))],"clipped",int((abs(x)>.999).sum()))
    L=pickle.load(open(f"../out/{k}.log","rb"));H=[n for n in L if n[5]];bad={}
    for i,a in enumerate(H):
        for b in H[i+1:]:
            t0=max(a[0],b[0]);t1=min(a[0]+a[1],b[0]+b[1])
            if t1-t0>=.9 and (a[2]-b[2])%12 in(1,11) and abs(a[2]-b[2])<26:bad[(round(t0,1),nm(int(a[2])),a[3],nm(int(b[2])),b[3])]=round(t1-t0,1)
    print(" rubs",len(bad),sorted((*q,d) for q,d in bad.items())[:22])
