# Reads the finished tune back from the sound and compares it with the written notes, in hundredths of a half step.
import sys,pickle
from engine import *
for k in sys.argv[1:]:
    log,T=pickle.load(open(f"out/{k}.log","rb"));z=np.load(f"out/{k}-stems.npz");y=z["mel"].astype(float);o=[];bad=[]
    for b,d,m,i,v,h in log:
        if i not in("horn","hornm","vc","cl","fl","vn","chime","glock","fl","ob","bsn","va") or d<1 or (i=="vc" and v<.42):continue
        a=int((np.interp(b,range(400),T)+.6+.12)*SR);g=y[a:a+int(.55*SR)]
        if len(g)<9000 or np.sqrt((g**2).mean())<1e-4:continue
        n=2**18;F=abs(np.fft.rfft(g*np.hanning(len(g)),n));f=np.arange(len(F))*SR/n;f0=hz(m);p,q=np.searchsorted(f,(f0*.945,f0*1.058));j=p+int(np.argmax(F[p:q]));c=1200*np.log2(f[j]/f0)
        if F[j]<.03*F.max():continue
        o.append(c)
        if abs(c)>25:bad.append((b,int(m),i,int(c)))
    o=np.array(o);print(k,len(o),"notes, middle",round(float(np.median(o)),1),"nine in ten within",round(float(np.percentile(abs(o),90)),1),"off:",bad[:12])
    ph=butter(2,(300,9000),"band",fs=SR,output="sos");R=lambda s:20*np.log10(np.sqrt((s**2).mean())+1e-9)
    A=z["all"].astype(float);print("  on a phone, dB against everything:",{q:round(float(R(sosfilt(ph,z[q].astype(float)))-R(sosfilt(ph,A))),1) for q in z if q!="all"})
