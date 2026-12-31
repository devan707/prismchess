# The Road's own music and its dogs, written and played by this file. The instruments are Dungeon Raid's (dungeon/tools/music.py), the pieces are new.
# Three loops: the only torch burns, the torch is dying, the run after the Wizard's light.
# Every sound wraps round the end of its loop, so there is no seam. Each file carries PRE seconds of extra at both ends.
import numpy as np,subprocess,sys
SR=44100;PRE=.25;rng=np.random.default_rng(7);OUT="/root/work/snd/"
N={n:i for i,n in enumerate(["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"])}
def hz(n):o=int(n[-1]);return 440*2**((N[n[:-1]]+12*(o+1)-69)/12)
def filt(x,lo=0,hi=20000,soft=2):
    F=np.fft.rfftfreq(len(x),1/SR)+1e-6;g=1/np.sqrt(1+(F/hi)**(2*soft))
    if lo:g/=np.sqrt(1+(lo/F)**(2*soft))
    return np.fft.irfft(np.fft.rfft(x)*g,len(x))
def saw(f,n,det=0):t=np.arange(n)/SR;p=rng.random();x=(f*(1+det)*t+p)%1;return 2*x-1
def env(n,a,r):e=np.ones(n);a=max(2,int(a*SR));r=max(2,int(r*SR));e[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2;e[-r:]*=np.cos(np.linspace(0,np.pi/2,r))**2;return e
class Loop:
    def __init__(s,sec):s.n=int(sec*SR);s.dry=np.zeros((2,s.n));s.wet=np.zeros((2,s.n))
    def add(s,x,at,vol=1,pan=0,wet=.3):
        i=(int(at*SR)+np.arange(len(x)))%s.n
        for ch,g in((0,np.cos((pan+1)*np.pi/4)),(1,np.sin((pan+1)*np.pi/4))):np.add.at(s.dry[ch],i,x*vol*g);np.add.at(s.wet[ch],i,x*vol*g*wet)
    def save(s,name,room=2.8,dark=3200,loud=.16):
        out=s.dry.copy()
        for ch in(0,1): # a stone hall: noise that dies away, darker as it goes
            m=min(s.n,int(room*1.6*SR));t=np.arange(m)/SR;ir=rng.standard_normal(m)*np.exp(-6.9*t/room);ir[:int(.018*SR)]=0;ir=filt(ir,120,dark,1);ir/=np.sqrt((ir**2).sum())
            full=np.zeros(s.n);full[:m]=ir;out[ch]+=np.fft.irfft(np.fft.rfft(s.wet[ch])*np.fft.rfft(full),s.n)
        F=np.fft.rfftfreq(s.n,1/SR)+1e-6 # phone speakers play almost nothing under 250, so the weight sits above it and the deep part is only for headphones
        g=1/np.sqrt(1+(42/F)**6)*(.30+.70/(1+(170/F)**3))*(1+1.5/(1+(480/F)**2)/(1+(F/5200)**2));out=np.array([np.fft.irfft(np.fft.rfft(c)*g,s.n) for c in out])
        heard=np.array([filt(c,250,9000,2) for c in out]);out*=loud*.62/np.sqrt((heard**2).mean());out=np.tanh(out*1.15)/1.15;p=int(PRE*SR);x=np.concatenate([out[:,-p:],out,out[:,:p]],1)
        raw=(np.clip(x.T,-1,1)*32000).astype("<i2").tobytes()
        subprocess.run(["ffmpeg","-y","-loglevel","error","-f","s16le","-ar",str(SR),"-ac","2","-i","-","-b:a","112k",OUT+name],input=raw,check=True);print(name,round(s.n/SR,3),"s peak",round(float(abs(out).max()),2));return out
def pad(f,sec,hi=700,vow=True): # low voices
    n=int(sec*SR);x=sum(saw(f,n,d) for d in(-.006,-.0021,.0017,.0055));t=np.arange(n)/SR
    if vow:x=filt(x,250,480,2)*1.2+filt(x,650,900,3)*.8+filt(x,2200,2700,3)*.16
    else:x=filt(x,0,hi,2)
    return x*env(n,sec*.28,sec*.4)*(1+.12*np.sin(2*np.pi*4.6*t))/4
def lute(f,sec=2.6,bright=.5):
    P=int(round(SR/f));n=int(sec*SR);y=np.zeros(n+P+1);y[:P]=filt(rng.uniform(-1,1,P),0,1500+4000*bright,1);y[:P]-=y[:P].mean();k=.9965**(110/f*.6+.4) 
    for i in range(P,n,P):a=y[i-P:i];b=np.concatenate([[y[i-P-1] if i>P else 0],a[:-1]]);y[i:i+P]=(.5*a+.5*b)*k
    return y[:n]*env(n,.002,.5)
def drum(f=62,sec=1.1,snap=.35):
    n=int(sec*SR);t=np.arange(n)/SR;ph=2*np.pi*np.cumsum(f*(1+1.6*np.exp(-t*34)))/SR;x=np.sin(ph)*np.exp(-t*5.2)+.35*np.sin(ph*1.59)*np.exp(-t*11)
    return x+snap*filt(rng.standard_normal(n),150,1400,1)*np.exp(-t*42)
def bow(f,sec,hi): # short, rough low strings
    n=int(sec*SR);x=saw(f,n,-.003)+saw(f,n,.0033)+.6*saw(f/2,n);t=np.arange(n)/SR;return filt(x,60,hi,2)*env(n,.012,sec*.55)*(.75+.25*np.exp(-t*14))/2.4
def brass(f,sec):
    n=int(sec*SR);x=sum(saw(f,n,d) for d in(-.004,.0,.0045));t=np.arange(n)/SR;w=np.clip(t/.09,0,1)*np.exp(-t*1.1);return (filt(x,0,420,2)*(1-w)+filt(x,0,1700,2)*w)*env(n,.03,sec*.45)/3
def drip(f):n=int(.35*SR);t=np.arange(n)/SR;return np.sin(2*np.pi*(f*t+f*.5*t*t*2))*np.exp(-t*26)*env(n,.002,.1)
def ring(f):n=int(4*SR);t=np.arange(n)/SR;return sum(np.sin(2*np.pi*f*r*t+i)*np.exp(-t*(.9+i*.6))/(i+1) for i,r in enumerate([1,2.76,5.4,8.93]))*env(n,.004,1)
def drone(L,notes,vol,hi):
    n=L.n;t=np.arange(n)/SR;T=n/SR
    for i,f in enumerate(notes):
        f=round(f*T)/T;x=sum(((np.round(f*T*(1))/T+k/T)*t+rng.random())%1*2-1 for k in(-1,0,1))/3 # whole turns, so it joins up
        slow=1+.3*np.sin(2*np.pi*(i+2)*t/T+i);L.add(filt(x,0,hi,2)*slow,0,vol/(1+i*.5),(-.4,.4,0)[i%3],.25)
    air=filt(rng.standard_normal(n),180,520,2);L.add(air*(.6+.4*np.sin(2*np.pi*3*t/T)),0,vol*.22,0,.4)

# ---- Suspense: sounds with no tune in them
def sweep(sec,mid,width,vol,step=.12): # noise whose pitch and loudness wander: mid(t) and vol(t) over 0..1
    n=int(sec*SR);h=int(step*SR);w=np.hanning(2*h);y=np.zeros(n+4*h)
    for i in range(0,n,h):
        p=i/n;m=mid(p);y[i:i+2*h]+=filt(rng.standard_normal(2*h),m/width,m*width,2)*w*vol(p)
    return y[:n]*env(n,.02,.05)
def shiver(f,sec,a=.55,r=.12,hi=3600): # high strings, bows trembling, swelling up and then cut off
    n=int(sec*SR);t=np.arange(n)/SR;x=sum(saw(f,n,d) for d in(-.0045,-.0016,.0019,.0052));k=int(sec*13)+2
    q=np.interp(t*13,np.arange(k+1),rng.uniform(.35,1,k+1))*(.6+.4*abs(np.sin(2*np.pi*6.5*t)));return filt(x,f*.8,hi,2)*q*(t/sec)**1.6*env(n,sec*a,r)/4
def cello(f,sec): # one low string, slow, leaning in
    n=int(sec*SR);t=np.arange(n)/SR;v=.0035*np.sin(2*np.pi*4.8*t)*np.clip(t/1.2-.3,0,1);p=np.cumsum(f*(1+v))/SR;x=2*(p%1)-1+.7*(2*((p*1.0023+.3)%1)-1)
    x=filt(x,80,520,1)+.5*filt(x,900,1500,2);return (x+.10*filt(rng.standard_normal(n),900,2600,1))*env(n,sec*.35,sec*.45)/1.8
def metal(f,sec=6): # a bowed metal bowl, bending as it rings
    n=int(sec*SR);t=np.arange(n)/SR;y=np.zeros(n)
    for i,r in enumerate((1,1.37,1.93,2.71,3.46,4.62)):
        b=1+.012*np.sin(2*np.pi*(.31+.11*i)*t+i*2)*np.exp(-t*.2);y+=np.sin(2*np.pi*np.cumsum(f*r*b)/SR)*(.55+.45*np.sin(2*np.pi*(1.3+.7*i)*t+i))/(1+i*.55)
    return y*env(n,sec*.3,sec*.6)/2.5
def creak(sec,lo=17,hi=46): # an old door: it sticks and slips
    n=int(sec*SR);y=np.zeros(n);at=0.
    while at<sec-.05:
        p=at/sec;y[int(at*SR)]=rng.uniform(.5,1)*np.sin(np.pi*p)**.6;at+=1/(lo+(hi-lo)*np.sin(np.pi*p*1.4)**2)*rng.uniform(.82,1.2)
    return (filt(y,430,620,3)*1.2+filt(y,980,1250,3)+filt(y,2100,2500,3)*.5)*14
def chain(k=16,sec=1.6):
    n=int((sec+.7)*SR);y=np.zeros(n);t=np.arange(int(.3*SR))/SR
    for a in np.sort(rng.uniform(0,sec,k)):f=rng.uniform(1500,3300);i=int(a*SR);y[i:i+len(t)]+=sum(np.sin(2*np.pi*f*r*t) for r in(1,1.51,2.33))*np.exp(-t*30)*rng.uniform(.2,1)
    return y/3
def step_(): # a boot on stone, far away
    n=int(.4*SR);t=np.arange(n)/SR;return filt(rng.standard_normal(n),180,900,2)*np.exp(-t*38)*1.6+np.sin(2*np.pi*120*t)*np.exp(-t*30)*.8
def knock(f=420):n=int(.16*SR);t=np.arange(n)/SR;return (np.sin(2*np.pi*f*t)+.6*np.sin(2*np.pi*f*2.41*t))*np.exp(-t*60)+.25*filt(rng.standard_normal(n),800,4000,1)*np.exp(-t*120)
def tick(f,m=1.):n=int(.24*SR);return lute(f,.7,.35)[:n]*np.exp(-np.arange(n)/SR*15) # a string held short, like a clock
def heart(L,at,vol,gap=.30):
    n=int(.5*SR);t=np.arange(n)/SR
    for a,v,f in((at,1,64),(at+gap,.7,56)):
        x=np.sin(2*np.pi*np.cumsum(f*(1+2.2*np.exp(-t*30)))/SR)*np.exp(-t*11)+.5*np.sin(2*np.pi*f*3*t)*np.exp(-t*20)+.25*filt(rng.standard_normal(n),180,520,2)*np.exp(-t*30);L.add(x*env(n,.004,.1),a,vol*v,0,.35)
def riser(f0,f1,sec): # strings sliding up, louder and louder, then nothing
    n=int(sec*SR);p=np.linspace(0,1,n);y=np.zeros(n)
    for d in(1,1.0595,1.414,2.004):f=f0*(f1/f0)**(p**1.3)*d;c=np.cumsum(f)/SR+rng.random();y+=2*(c%1)-1
    q=.6+.4*np.sin(2*np.pi*np.cumsum(5+9*p)/SR);return filt(y,250,3200,2)*q*p**2.2*env(n,.2,.05)/4
def growl(sec,vol=1): # breath in a very big throat
    n=int(sec*SR);t=np.arange(n)/SR;p=t/sec;r=.5+.5*np.sign(np.sin(2*np.pi*np.cumsum(27-9*p)/SR))*rng.uniform(.6,1);x=rng.standard_normal(n)
    return (filt(x*r,180,520,2)*1.5+filt(x*r,700,1300,2)*.6+filt(x,2200,3600,2)*.10)*np.sin(np.pi*p**.7)**1.5*vol
def deep(L,at,vol):L.add(drum(46,2.4,.5),at,vol,0,1.1);L.add(filt(rng.standard_normal(int(1.6*SR)),120,700,1)*np.exp(-np.arange(int(1.6*SR))/SR*4),at,vol*.35,0,1.2)
def wind(L,vol):L.add(sweep(L.n/SR,lambda p:420+230*np.sin(2*np.pi*3*p)+120*np.sin(2*np.pi*7*p+1),1.25,lambda p:.55+.45*np.sin(2*np.pi*2*p-1)),0,vol,.2,.5);L.add(sweep(L.n/SR,lambda p:900+350*np.sin(2*np.pi*5*p+2),1.15,lambda p:max(0,np.sin(2*np.pi*4*p+2))),0,vol*.5,-.5,.6)


# ---- The Road
def flute(f,sec,bend=0): # a wooden flute, breathy
    n=int(sec*SR);t=np.arange(n)/SR;v=.006*np.sin(2*np.pi*5.1*t)*np.clip(t/.5-.4,0,1);ff=f*(1+v)*(1-bend*np.exp(-t*18));p=2*np.pi*np.cumsum(ff)/SR
    x=np.sin(p)+.28*np.sin(2*p)+.10*np.sin(3*p);b=filt(rng.standard_normal(n),f*.9,f*2.2,2);return (x+.35*b)*env(n,.06,min(.35,sec*.4))/1.4
def horn(f,sec): # a hunting horn, far off
    n=int(sec*SR);t=np.arange(n)/SR;x=sum(saw(f,n,d) for d in(-.002,.0025));w=np.clip(t/.16,0,1);return (filt(x,0,f*2.2,2)*(1-w)+filt(x,0,f*5,2)*w)*env(n,.05,sec*.4)/2.2
def frame(v=1,hi=False): # a frame drum: a low hit, or the rim
    n=int(.5*SR);t=np.arange(n)/SR
    if hi:return (np.sin(2*np.pi*310*t)*np.exp(-t*34)*.6+filt(rng.standard_normal(n),900,4200,1)*np.exp(-t*60)*.6)*v
    return (np.sin(2*np.pi*np.cumsum(88*(1+1.1*np.exp(-t*40)))/SR)*np.exp(-t*11)+.45*np.sin(2*np.pi*207*t)*np.exp(-t*22)+.25*filt(rng.standard_normal(n),250,1500,1)*np.exp(-t*55))*v
def shake(v=1):n=int(.09*SR);return filt(rng.standard_normal(n),3500,8500,1)*np.exp(-np.arange(n)/SR*55)*v
RUN=("D3","A3","D4","Eb4","D4","A3") # the road's own figure: six quick notes, like paws
def forest(): # one torch: the figure walks, the forest is all around it
    e=60/88/3*1.5;bar=6*e;L=Loop(24*bar);drone(L,[hz("D2"),hz("A2"),hz("D3")],.13,420);wind(L,.24);root=[0,0,0,-2,0,0,1,1,0,0,-2,-2,-4,-4,1,1,0,0,0,-2,-4,-2,1,1]
    for i,k in enumerate(root):
        q=2**(k/12);thin=i in(0,1,11,16,17)
        for j,n in enumerate(RUN):
            if thin and j%3:continue
            L.add(lute(hz(n)*q*(2**(1/12) if n=="Eb4" and k not in(0,1) else 1),1.5,.42 if j%3 else .6),i*bar+j*e,(.46 if j%3==0 else .30)*(1 if i%8<6 else 1.15),(-.35,.1,.35,.5,.25,-.1)[j],.4)
        if i>1:
            L.add(frame(1),i*bar,.55,0,.35)
            if i%2:L.add(frame(.7),i*bar+4*e,.42,-.1,.35)
            if i>7:
                for j in(2,3,5):L.add(frame(.5,True),i*bar+j*e,.13,.45,.5)
    tune=[(4,"A4",3),(4.5,"D5",3),(5,"Eb5",4),(5.67,"D5",2),(6,"Bb4",5),(6.84,"A4",1),(7,"G4",5),(12,"A4",3),(12.5,"D5",3),(13,"F5",4),(13.67,"Eb5",2),(14,"D5",4),(14.67,"Bb4",2),(15,"Eb5",6),(20,"D5",3),(20.5,"C5",3),(21,"Bb4",4),(21.67,"A4",2),(22,"Bb4",5),(22.84,"G4",1),(23,"A4",6)]
    for b,n,d in tune:L.add(flute(hz(n),d*e*1.08,.03),b*bar,.30,.25,.9)
    for b,n,d in[(8,"D3",11),(10,"C3",11),(16,"D3",11),(18,"D3",6),(19,"C3",5)]:L.add(cello(hz(n),d*e),b*bar,.34,-.3,.7)
    for b,c in[(9,("A4","D5")),(17,("A4","Eb5"))]:
        for j,n in enumerate(c):L.add(horn(hz(n)/2,4*e),b*bar+j*2*e,.15,(-.7,-.5)[j],1.4)
    for b,c in[(14,("Eb5","Bb5")),(22,("Eb5","A5"))]:
        for j,n in enumerate(c):L.add(shiver(hz(n),2*bar,.5,.2,3000),b*bar,.26,(-.6,.6)[j],.6)
    return L.save("road-1.mp3",2.6,3000,.125)
def dying(): # the torch is nearly out: the same figure, too fast, sliding up, and a clock under it
    e=60/112/3*1.5;bar=6*e;L=Loop(12*bar);drone(L,[hz("D2"),hz("Eb2"),hz("Ab2")],.17,480);wind(L,.2)
    for i in range(12):
        w=(i%6)/5;q=2**((0,0,1,1,3,4)[i%6]/12)
        for j,n in enumerate(RUN):L.add(tick(hz(n)*q),i*bar+j*e,(.62 if j%3==0 else .42)*(.7+.4*w),(-.35,.1,.35,.5,.25,-.1)[j],.35);L.add(knock(700 if j%3 else 520),i*bar+j*e,.05+.06*w,(.5,-.5)[j%2],.5)
        heart(L,i*bar,.7+.25*w,.22);L.add(frame(1),i*bar,.5,0,.3);L.add(frame(.8),i*bar+3*e,.3+.2*w,0,.3)
    for b in(3,9):L.add(riser(hz("D4"),hz("Ab5"),3*bar),b*bar,.46,.1,.5)
    for b,c in[(0,("D4","Eb4")),(4,("F4","Gb4")),(6,("D4","Ab4")),(10,("G4","Ab4"))]:
        for j,n in enumerate(c):L.add(shiver(hz(n),2*bar,.3,.2,3000),b*bar,.42,(-.6,.6)[j],.5)
    return L.save("road-2.mp3",2.2,3000,.14)
def run(): # the light has come: everybody runs, the figure in the low strings, drums, and the horns answer
    e=60/132/3*1.5;bar=6*e;L=Loop(32*bar);drone(L,[hz("D2"),hz("A2")],.12,420);root=[0,0,-2,-2,-4,-4,-2,-2]*2+[0,0,3,3,5,5,-4,-2]+[0,0,-2,-2,-4,-4,1,1]
    for i,k in enumerate(root):
        q=2**(k/12);calm=i in(15,16,17);big=i%8==0
        for j,n in enumerate(RUN):L.add(bow(hz(n)*q*(2**(1/12) if n=="Eb4" and k not in(0,1) else 1),e*1.15,2300 if j%3==0 else 1300),i*bar+j*e,(.50 if j%3==0 else .30)*(.55 if calm else 1),-.3,.25);L.add(lute(hz(n)*q*2*(2**(1/12) if n=="Eb4" and k not in(0,1) else 1),.9,.6),i*bar+j*e,.13 if not calm else .24,.4,.4)
        if not calm:
            for j,v in((0,1),(3,.75),(5,.5)) if i%2==0 else((0,.95),(2,.5),(3,.8),(4,.5),(5,.7)):L.add(drum(58,.8,.45),i*bar+j*e,v*.62,-.1,.4)
            for j in range(6):L.add(shake(1 if j%3==0 else .6),i*bar+j*e,.12,.5,.2);
            if i%2:L.add(frame(.8,True),i*bar+3*e,.22,.3,.5)
        if big:deep(L,i*bar,.7)
    tune=[(4,"D4",6),(5,"F4",3),(5.5,"G4",3),(6,"A4",9),(7.5,"G4",3),(8,"F4",6),(9,"D4",6),(10,"C4",9),(11.5,"E4",3),(12,"F4",6),(13,"D4",6),(14,"E4",8),(18,"F4",6),(19,"A4",6),(20,"Bb4",9),(21.5,"A4",3),(22,"F4",6),(23,"G4",6),(24,"A4",6),(25,"D5",6),(26,"C5",9),(27.5,"Bb4",3),(28,"A4",6),(29,"F4",6),(30,"Bb4",6),(31,"G4",3),(31.5,"Eb4",3)]
    for b,n,d in tune:
        L.add(brass(hz(n)/1,d*e*1.05),b*bar,.34,-.35,.8);L.add(brass(hz(n)/2,d*e*1.05),b*bar,.24,.35,.8)
        if b>=18:L.add(flute(hz(n)*2,d*e*1.02),b*bar,.12,.2,.9)
    for b,c in[(2,("D4","A4")),(14,("E4","Bb4")),(22,("F4","C5")),(30,("Eb4","Bb4"))]:
        for j,n in enumerate(c):L.add(shiver(hz(n)*2,2*bar,.5,.15,3600),b*bar,.22,(-.6,.6)[j],.5)
    return L.save("road-3.mp3",2.0,3400,.15)

# ---- The dogs. A throat is a row of rough pulses, a mouth is a few bands that ring. Mono, short.
def voice(f,amp,mouth,rough=0,breath=.1): # f, amp: the pitch and the loudness at every sample. mouth: (Hz, width, strength)
    n=len(f);t=np.arange(n)/SR;k=int(n/SR*60)+3;wob=np.interp(np.arange(n)/SR*60,np.arange(k),rng.normal(0,1,k));ph=np.cumsum(f*(1+.012*wob*(1+3*rough)))/SR
    x=2*(ph%1)-1;x=np.diff(x,prepend=x[0])*.0+x-.5*(2*((ph*.5)%1)-1)*rough;x=x*(1-rough*.55*(1+np.sin(2*np.pi*np.cumsum(27+6*wob)/SR))*.5)+rng.standard_normal(n)*breath
    y=sum(filt(x,m-w/2,m+w/2,2)*g for m,w,g in mouth)+.12*filt(x,0,1200,1);return y*amp
def shape(sec,pts):n=int(sec*SR);return np.interp(np.linspace(0,1,n),[p for p,_ in pts],[v for _,v in pts])
def put(name,parts,sec,room=.5,wet=.25,peak=.85,hi=9000):
    n=int(sec*SR);o=np.zeros(n)
    for x,at,v in parts:i=int(at*SR);m=min(len(x),n-i);o[i:i+m]+=x[:m]*v
    m=int(room*1.4*SR);t=np.arange(m)/SR;ir=filt(rng.standard_normal(m)*np.exp(-6.9*t/room),150,3500,1);ir/=np.sqrt((ir**2).sum());w=np.fft.irfft(np.fft.rfft(o,n+m)*np.fft.rfft(ir,n+m),n+m)[:n]
    o=filt(o+wet*w,90,hi,2);o=np.tanh(o/abs(o).max()*1.6);o*=env(n,.002,.06);o*=peak/abs(o).max();raw=(o*32000).astype("<i2").tobytes()
    subprocess.run(["ffmpeg","-y","-loglevel","error","-f","s16le","-ar",str(SR),"-ac","1","-i","-","-b:a","96k",OUT+name],input=raw,check=True);np.save(OUT+name+".npy",o);print(name,sec)
SNARL=((420,260,1.),(1050,420,.8),(2350,900,.45),(3600,1200,.15))
def growl_(sec=.95,lo=74):return voice(shape(sec,((0,lo*.9),(.4,lo*1.15),(1,lo*.8))),shape(sec,((0,0),(.12,.8),(.6,1),(1,0))),SNARL,.75,.09)
def bark_(f=330,sec=.17):return voice(shape(sec,((0,f*.8),(.18,f*1.55),(.5,f*1.15),(1,f*.6))),shape(sec,((0,0),(.05,1),(.45,.75),(1,0))),((720,420,1.),(1450,600,.9),(2800,900,.5)),.4,.16)
def howl_(f=430,sec=3.2):
    n=int(sec*SR);t=np.arange(n)/SR;v=1+.008*np.sin(2*np.pi*5.2*t)*np.clip(t/1.2-.5,0,1);p=2*np.pi*np.cumsum(shape(sec,((0,f*.62),(.13,f*.98),(.2,f*1.12),(.55,f*1.08),(.8,f),(1,f*.7)))*v)/SR
    return (np.sin(p)+.42*np.sin(2*p+.4)+.16*np.sin(3*p)+.06*np.sin(4*p)+.05*filt(rng.standard_normal(n),f,f*3,1))*shape(sec,((0,0),(.1,.6),(.3,1),(.75,.8),(1,0)))
def yelp_(f=820,sec=.2):return voice(shape(sec,((0,f*.8),(.25,f*1.6),(.6,f*1.25),(1,f*.7))),shape(sec,((0,0),(.08,1),(.5,.6),(1,0))),((1100,600,1.),(2300,900,.8),(3600,1200,.35)),.12,.12)
def dogs():
    put("hound-growl.mp3",[(growl_(),0,1)],1.1,.4,.2)
    put("hound-snarl.mp3",[(growl_(.42,92),0,.7),(bark_(300,.2),.3,1.1),(bark_(340,.16),.52,.9)],.9,.4,.2)
    put("hound-bark.mp3",[(bark_(330),0,1),(bark_(360,.15),.26,.9)],.75,.9,.6,.8,5200)
    put("hound-yelp.mp3",[(yelp_(),0,1),(yelp_(700,.16),.22,.7)],.6,.5,.3)
    put("hound-howl.mp3",[(howl_(430),0,1),(howl_(362,2.9),.75,.6),(howl_(508,2.2),1.3,.35)],4.2,1.9,.8,.8,4200)
    n=int(.8*SR);t=np.arange(n)/SR;hiss=filt(rng.standard_normal(n),1800,7500,1)*(np.exp(-t*5)*(1-np.exp(-t*60)));pop=sum(np.roll(filt(rng.standard_normal(n),400,2500,1)*np.exp(-t*160),int(a*SR)) for a in(.03,.11,.24))
    put("torch-out.mp3",[(hiss,0,1),(pop,0,.7)],.8,.3,.15)
def light(): # his light appears and grows: soft glass notes that pile up, rising, over 2 seconds, and stop where the flash begins
    n=int(2.0*SR);t=np.arange(n)/SR;o=np.zeros(n)
    for i,(f,at) in enumerate(((587.33,.0),(880,.35),(1174.66,.7),(1479.98,1.0),(1760,1.25),(2349.3,1.5))):
        u=np.clip(t-at,0,None);o+=np.sin(2*np.pi*f*u*(1+.004*u)+.6*np.sin(2*np.pi*5.5*u))*np.clip(u/(1.9-at),0,1)**1.6/(1+i*.35)
        o+=.35*np.sin(2*np.pi*f*2.003*u)*np.clip(u/(1.9-at),0,1)**2/(1+i*.5)
    o+=.5*filt(rng.standard_normal(n),2500,8000,1)*(t/2)**4
    put("light-rise.mp3",[(o*env(n,.3,.04),0,1)],2.05,1.4,.5,.8,8500)
def whistle(): # the jailer calls his hounds: two notes between the teeth, the second one bent up, with some air in it
    n=int(.95*SR);t=np.arange(n)/SR;f=np.interp(t,[0,.05,.2,.27,.33,.55,.72,.95],[1500,1850,1900,1700,1750,2350,2500,2300]);ph=2*np.pi*np.cumsum(f*(1+.006*np.sin(2*np.pi*23*t)))/SR
    a=np.interp(t,[0,.02,.18,.24,.29,.33,.6,.74,.95],[0,1,.85,0,0,1,.95,0,0]);x=(np.sin(ph)+.08*np.sin(2*ph))*a+.10*filt(rng.standard_normal(n),1600,5000,1)*a
    put("jailer-whistle.mp3",[(x,0,1)],1.5,1.6,.55,.8,7000)
if __name__=="__main__":
    want=sys.argv[1:] or ["forest","dying","run","dogs"]
    for w in want:globals()[w]()
