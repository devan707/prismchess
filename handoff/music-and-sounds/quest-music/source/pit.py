import sys,pickle
from engine import *
BP={"castle-room-1":88,"castle-room-2":92,"castle-room-3":76,"gate-1":60,"gate-2":100,"gate-3":108,"escape-1":80,"escape-2":144}
for k in sys.argv[1:]:
    log=pickle.load(open(f"../out/{k}.log","rb"));y=np.load(f"../out/{k}-stems.npz")["mel"].astype(float);o=[];bad=[];q=60/BP[k]
    for b,d,m,i,v,h in log:
        if not h or d*q<.75 or i in("cb","tuba","vctr","vntr","vcp"):continue
        a=int((b*q+1.+.12)*SR);g=y[a:a+int(.5*SR)]
        if len(g)<9000 or np.sqrt((g**2).mean())<1e-4:continue
        n=2**18;F=abs(np.fft.rfft(g*np.hanning(len(g)),n));f=np.arange(len(F))*SR/n;f0=hz(m);p,r=np.searchsorted(f,(f0*.945,f0*1.058));j=p+int(np.argmax(F[p:r]))
        if F[j]<.03*F.max():continue
        c=1200*np.log2(f[j]/f0);o.append(c)
        if abs(c)>25:bad.append((round(b,1),NM12[int(m)%12]+str(int(m)//12-1),i,int(c)))
    o=np.array(o);print(k,len(o),"middle",round(float(np.median(o)),1),"nine in ten within",round(float(np.percentile(abs(o),90)),1),"off",len(bad),bad[:10])
