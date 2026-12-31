# Finds what pitch each recorded note really is, so every instrument can be put in tune. Writes tune.json.
import numpy as np,glob,re,os,json,warnings
from scipy.io import wavfile
from concurrent.futures import ProcessPoolExecutor
warnings.filterwarnings("ignore")
A="/home/claude/sgossner/vsco-2-ce/";B="/home/claude/sgossner/vcsl/";S=B+"Idiophones/Struck Idiophones/";H=B+"Chordophones/Composite Chordophones/"
SETS={"horn":A+"Brass/F Horn/sus","hornm":A+"Brass/F Horn/mute","hornst":A+"Brass/F Horn/stac","tbn":A+"Brass/Tenor Trombone/sus","tuba":A+"Brass/Tuba/sus","vc":A+"Strings/Cello Section/susvib","vcsp":A+"Strings/Cello Section/spic","vcpz":A+"Strings/Cello Section/pizzT","vctr":A+"Strings/Cello Section/trem",
"va":A+"Strings/Viola Section/susvib","vatr":A+"Strings/Viola Section/trem","vapz":A+"Strings/Viola Section/pizz","vn":A+"Strings/Violin Section/susVib","vntr":A+"Strings/Violin Section/Trem","vnpz":A+"Strings/Violin Section/Pizz","cb":A+"Strings/Solo Contrabass/SusVib","cbpz":A+"Strings/Solo Contrabass/Pizz","bsn":A+"Woodwinds/Bassoon/vib","cl":A+"Woodwinds/Clarinet/susLong","fl":A+"Woodwinds/Flute/susvib","ob":A+"Woodwinds/Oboe/Vib",
"vnsp":A+"Strings/Violin Section/Spic","vasp":A+"Strings/Viola Section/spic","flst":A+"Woodwinds/Flute/stac","mar":S+"Marimba","harp":H+"Concert Harp","glass":B+"Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow","vibow":S+"Vibraphone/Bowed","vib":S+"Vibraphone/Soft Mallets","chime":S+"Hand Chimes","glock":S+"Glockenspiel","tbell":S+"Tubular Bells 1","mbira":B+"Idiophones/Plucked Idiophones/Kalimba, Tanzania","kenya":B+"Idiophones/Plucked Idiophones/Kalimba, Kenya","psal":B+"Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow","timp":B+"Membranophones/Struck Membranophones/Timpani 1/Hit"}
N={n:i for i,n in enumerate(["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"])}
def load(p):
    r,x=wavfile.read(p);x=x.astype(np.float64)/(2**31 if x.dtype==np.int32 else 2**15 if x.dtype==np.int16 else 1)
    return r,(x if x.ndim>1 else np.stack([x,x],1))
def one(a):
    k,p=a;m=re.search(r"(?<![A-Za-z])([A-G]#?)(-?\d)(?![0-9])",os.path.basename(p));r,x=load(p);y=x.mean(1);pk=abs(y).max()
    st=int(np.argmax(abs(y)>pk*.05));seg=y[st+int(.15*r):st+int(1.4*r)]
    if len(seg)<r*.25:seg=y[st:st+int(1.0*r)]
    n=2**18;F=abs(np.fft.rfft(seg*np.hanning(len(seg)),n));f=np.arange(len(F))*r/n;name=None
    if m:
        pc=N[m[1]];o=int(m[2]);best=[]
        for d in(-1,0,1,2,3): # which octave the name means
            mid=12*(o+1+d)+pc;f0=440*2**((mid-69)/12)
            if f0>5000 or f0<25:best.append((d,0));continue
            def pkat(q):
                w=(f>q*.965)&(f<q*1.036);return F[w].max() if w.any() else 0
            odd=pkat(f0)+.8*pkat(3*f0)+.5*pkat(5*f0);best.append((d,odd+.3*pkat(2*f0)))
        name=(pc,o,[(d,round(float(v/F.max()),2)) for d,v in best])
    top=f[np.argmax(F*(f>40))]
    return k,p,name,float(top),len(y)/r,float(pk),r,x.shape[1],st/r
if __name__=="__main__":
    js=[(k,p) for k,d in SETS.items() for p in sorted(glob.glob(glob.escape(d)+"/*.wav"))]
    with ProcessPoolExecutor(4) as ex:R=list(ex.map(one,js,chunksize=8))
    json.dump(R,open("scan.json","w"))
    for k in SETS:
        rs=[r for r in R if r[0]==k];tot={}
        for r in rs:
            if r[2]:
                for d,v in r[2][2]:tot[d]=tot.get(d,0)+v
        # strongest partial against the named note
        off=[round(69+12*np.log2(r[3]/440)-(12*(r[2][1]+1)+r[2][0]),1) for r in rs if r[2]]
        print(k,len(rs),"rate",{r[6] for r in rs},"len %.1f-%.1f"%(min(r[4] for r in rs),max(r[4] for r in rs)),"start %.2f"%max(r[8] for r in rs),"pk %.2f-%.2f"%(min(r[5] for r in rs),max(r[5] for r in rs)),{d:round(v/len(rs),2) for d,v in tot.items()},"top-name",off[:14])
