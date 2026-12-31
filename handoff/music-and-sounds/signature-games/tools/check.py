# What can be measured without ears: loudness over time, tune against the rest on a phone speaker, tone against today's two tracks, clashes in the score.
import sys,importlib
from engine import *
def rd(p):
    raw=subprocess.run(["ffmpeg","-loglevel","error","-i",p,"-f","f32le","-ac","2","-ar",str(SR),"-"],capture_output=True).stdout;return np.frombuffer(raw,"f4").reshape(-1,2).astype(float)
def rms(y,w=3.):
    n=int(w*SR);return np.array([np.sqrt((y[i:i+n]**2).mean()) for i in range(0,len(y)-n//2,n)])
db=lambda v:20*np.log10(np.maximum(v,1e-6));BD=((30,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,9000))
phone=butter(2,(300,9000),"band",fs=SR,output="sos")
def tone(x):
    F=abs(np.fft.rfft(x.mean(1)))**2;f=np.fft.rfftfreq(len(x),1/SR);T=F.sum();return [int(round(10*np.log10(F[(f>=a)&(f<b)].sum()/T))) for a,b in BD]
if __name__=="__main__":
    M="/home/user/prismchess/src/assets/music/"
    for p in [M+"1-felt-piano.mp3",M+"2-harp-and-strings.mp3"]+[f"out/{k}.mp3" for k in sys.argv[1:]]:
        x=rd(p);y=x.mean(1);print("\n"+os.path.basename(p),f"{len(x)/SR:.1f}s",lufs(p));print(" tone dB",tone(x),"side/mid dB",round(float(db(np.sqrt(((x[:,0]-x[:,1])**2).mean()))-db(np.sqrt(((x[:,0]+x[:,1])**2).mean()))),1))
        print(" loud/6s ",[int(round(v)) for v in db(rms(y,6))]);print(" phone/6s",[int(round(v)) for v in db(rms(sosfilt(phone,y),6))]);print(" first 50 ms, last 50 ms dB",round(float(db(np.sqrt((y[:2205]**2).mean()))),0),round(float(db(np.sqrt((y[-2205:]**2).mean()))),0),"biggest step",round(float(abs(np.diff(y)).max()),3),"clipped",int((abs(x)>.999).sum()))
        t=abs(np.diff(np.concatenate([[0],db(rms(sosfilt(phone,y),.05))])));print(" sudden rises over 12 dB in 50 ms:",int((np.diff(db(rms(sosfilt(phone,y),.05)))>12).sum()))
    for k in sys.argv[1:]:
        z=np.load(f"out/{k.split('-')[0]}-stems.npz");rest=None;print("\n"+k,"tune minus everything else on a phone, dB, per 6 s")
        if "all" in z:
            m=sosfilt(phone,z["mel"].astype(float));o=sosfilt(phone,z["all"].astype(float)-z["mel"]);print(" ",[int(round(a-b)) if a>-60 else "-" for a,b in zip(db(rms(m,6)),db(rms(o,6)))])
