from engine import *
import glob
for p in sorted(glob.glob(SETS["vc"]+"/susvib_[CDEG][34]_v3*"))+sorted(glob.glob(SETS["vctr"]+"/*[AB]2*")):
    nm=re.search(r"_([A-G])(\d)_",p);m=12*(int(nm[2])+2)+PC[nm[1]];r,x=load(p);y=x.mean(1);o=[]
    for t in(.3,.8,1.5,2.5,4):
        g=y[int(t*r):int((t+.5)*r)];n=2**19;F=abs(np.fft.rfft(g*np.hanning(len(g)),n));f=np.arange(len(F))*r/n;c=[]
        for h in(1,2,3,4):
            a,b=np.searchsorted(f,(hz(m)*h*.955,hz(m)*h*1.047));j=a+int(np.argmax(F[a:b]));c.append((round(1200*np.log2(f[j]/hz(m)/h)),round(float(F[j]/F.max()),2)))
        o.append(c)
    print(os.path.basename(p),m,"prep",round(prep(p,m)[1]),o)
z=np.load("out/castle-stems.npz");h=butter(2,(300,9000),"band",fs=SR,output="sos")
def t50(y):n=2205;y=y[:len(y)//n*n].reshape(-1,n);return 20*np.log10(np.sqrt((y**2).mean(1))+1e-9)
for k,q in(("castle","drums"),("castle","ost"),("christmas","bells"),("christmas","obb"),("mirrors","rev")):
    z=np.load(f"out/{k}-stems.npz");a=t50(sosfilt(h,z["all"].astype(float)));b=t50(sosfilt(h,z[q].astype(float)));w=b>np.percentile(b,97);print(k,q,"loudest hits minus all the rest at that moment, median dB",round(float(np.median((b-10*np.log10(np.maximum(10**(a/10)-10**(b/10),1e-9)))[w])),1))
