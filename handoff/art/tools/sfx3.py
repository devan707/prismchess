# sfx3.py : the second batch of sounds. Recorded takes trimmed so the loud moment lands at once, magic ones built from glass and air.
import sys; from sfx import *; import sfx
sfx.O='/mnt/project-files/ludo-prism-chess/sounds/second-batch/'; os.makedirs(sfx.O,exist_ok=True)
r=np.random.default_rng(211); T=lambda n:np.arange(int(n*SR))/SR; nz=lambda n:r.normal(size=int(n*SR)); u=lambda x:x/max(1e-9,np.abs(x).max())
bp=lambda a,l,h,o=2:sg.sosfilt(sg.butter(o,[l,h],'band',fs=SR,output='sos'),a)
def warm(a,f=170,g=.55): b=lp(a,f); h=hp(np.tanh(u(b)*3.2),f*.9); return u(u(hp(a,135,4))*.55+g*u(lp(hp(h,240),1300)))   # small phone speakers can't play the deepest part, so add its first overtones
def glass(n,fs,t0s,g,d): 
    t=T(n); o=np.zeros(len(t))
    for f,s,k in zip(fs,t0s,g):
        i=int(s*SR); m=len(t)-i; q=t[:m]; o[i:]+=k*sum(a*np.sin(2*np.pi*f*p*q+r.uniform(0,6))*np.exp(-q/(d/p**.7)) for p,a in((1,1),(2.76,.42),(5.4,.16),(1.006,.5)))*np.minimum(1,q/.002)
    return o
def sweep(n,f0,f1,pk,w,q=1.5):   # air passing: band noise whose pitch moves
    t=T(n); x=nz(n); o=np.zeros(len(t)); B=512
    for i in range(0,len(t),B):
        f=f0+(f1-f0)*min(1,i/len(t)); s=x[max(0,i-4096):i+B]; k=len(t[i:i+B]); o[i:i+k]=sg.sosfilt(sg.butter(2,[f/q,f*q],'band',fs=SR,output='sos'),s)[-k:]
    return u(o)*np.exp(-((t-pk)/w)**2)
J={}
def king():   # tip, then the hit, then a quiet ring
    a=rd(D+'kingtip.mp3'); p=np.abs(a); h=int(np.argmax(p>.35*p.max())); q=u(a[max(0,h-int(.004*SR)):]); w=u(lp(hp(a[max(0,h-int(.9*SR)):h-int(.05*SR)],120),3000)); n=1.35
    tilt=u(lp(bp(nz(.16),300,1500),2400))*np.sin(np.pi*np.linspace(0,1,int(.16*SR)))**2; roll=[(lp(q[:int(.10*SR)],2400),.15+x,g) for x,g in((.115,.30),(.20,.17),(.265,.09))]
    ring=glass(n-.16,[392,523],[0,.01],[1,.5],.42); save('checkmate',level(fade(room(mix([(tilt,0,.12),(q[:int(.30*SR)],.15,1),*roll,(u(ring),.16,.17)],n),.25,.14),o=.35),-21))
def cannon():
    a=rd(D+'cannon.mp3'); a=a[onset(a,.25):][:int(.55*SR)]; b=warm(a,190,.9); thump=u(lp(hp(nz(.10),160),1100))*np.exp(-T(.10)/.022); save('launch-cannon',level(fade(room(mix([(lp(b,2600),0,1),(thump,0,.8)],.6),.22,.14),o=.26),-20))
def fireball():
    a=rd(D+'fireball.mp3'); q=a[int(.62*SR):int(1.05*SR)]; q=hp(q,140); save('launch-fireball',level(fade(room(mix([(u(q),0,1),(sweep(.42,700,1900,.10,.09),0,.22)],.44),.12,.08),.012,.18),-22))
def ice():
    a=rd(D+'ice.mp3'); a=a[onset(a,.18):][:int(.36*SR)]; save('launch-ice',level(fade(room(mix([(u(lp(hp(a,260),4600)),0,1),(sweep(.36,3200,1500,.07,.08),0,.25)],.38),.12,.08),o=.16),-24))
def dagger():
    a=rd(D+'dagger.mp3'); a=a[onset(a,.12):][:int(.2*SR)]; save('launch-dagger',level(fade(room(mix([(u(lp(hp(a,500),6500)),0,.6),(sweep(.24,2600,1300,.06,.055,1.35),0,.8)],.25),.06,.05),.004,.09),-25))
def hitfire():
    a=rd(D+'hitfire.mp3'); a=a[onset(a,.35):][:int(.46*SR)]; save('hit-fire',level(fade(room(mix([(u(hp(a,110)),0,1),(low(.12,150,.03),0,.3)],.5),.15,.1),o=.22),-21))
def hitblade():
    a=rd(D+'hitblade.mp3'); a=a[onset(a,.3):][:int(.17*SR)]; save('hit-blade',level(fade(room(mix([(u(lp(hp(a,200),2900,3)),0,1),(low(.10,190,.02),0,.5)],.24),.09,.1),o=.09),-22))
def boom():
    a=rd(D+'explosion.mp3'); a=a[onset(a,.2):][:int(.85*SR)]; b=warm(a,170,1.1); t=T(.9); burst=u(lp(hp(nz(.9),130),900))*np.minimum(1,t/.008)*np.exp(-t/.13); c=rd(D+'capture.mp3'); k=c[int(.74*SR):int(.88*SR)]; k=u(k[onset(k):]); bits=[(lp(k,2400),x,g) for x,g in((.30,.16),(.42,.11),(.55,.12),(.68,.06))]
    save('explosion',level(fade(room(mix([(b,0,.7),(burst,0,1.0),*bits],.92),.3,.18),o=.3),-19))
def chomp():
    a=rd(D+'chomp.mp3'); q=u(a[int(.62*SR):int(1.0*SR)]); p=np.abs(q); i=max(0,int(np.argmax(p>.45))-int(.006*SR)); q=q[i:][:int(.24*SR)]; save('chomp',level(fade(room(mix([(lp(hp(q,180),4200),0,1),(low(.09,170,.02),0,.6)],.32),.10,.1),o=.10),-22))
def shark():
    a=rd(D+'shark.mp3'); q=u(hp(a,110)); sp=q[:int(1.2*SR)]; t=T(.34); surge=u(lp(bp(nz(.34),260,1700),2300))*(np.linspace(.35,1,len(t))**1.6); c=rd(D+'chomp.mp3'); b=u(c[int(.62*SR):int(1.0*SR)]); p=np.abs(b); b=b[max(0,int(np.argmax(p>.45))-250):][:int(.16*SR)]
    save('shark',level(fade(room(mix([(surge,0,.38),(lp(hp(b,180),4200),.29,.75),(low(.12,130,.03),.29,.4),(lp(sp,5200)*np.exp(-T(len(sp)/SR)/.35)[:len(sp)],.33,.8)],1.05),.2,.1),.02,.35),-21))
def portal():
    n=.82; a=rd(D+'portal.mp3'); q=a[int(.95*SR):int((.95+n)*SR)]; b=warm(q,190,.8); t=T(n); e=np.sin(np.pi*np.clip(t/n,0,1))**.8; w=u(lp(bp(nz(n),240,1200),1700))*(1+.7*np.sin(2*np.pi*(3*t+3.2*t**2))); m=min(len(b),len(t)); save('portal',level(fade((b[:m]*.6+u(w)[:m]*.8)*e[:m],.02,.2),-23))
def magic():
    n=.46; t=T(n); g=glass(n,[1480,1865,2230,2790,3310],[0,.035,.075,.12,.17],[.6,.5,.45,.35,.25],.13); save('launch-magic',level(fade(room(u(lp(g,5200))*.5+sweep(n,1300,2900,.16,.13)*.5,.2,.14),.006,.18),-24))
    n=.75; t=T(n); g=glass(n,[660,990,1390,1760,2490,3100],[0,.004,.02,.06,.11,.17],[.8,.6,.5,.35,.25,.18],.26); bl=u(lp(hp(nz(n),220),1500))*np.minimum(1,t/.025)*np.exp(-t/.17); save('magic-burst',level(fade(room(u(lp(g,4800))*.6+bl*.55,.28,.18),.003,.32),-22))
def raise_():
    n=.92; t=T(n); f=D+'raise.mp3'; br=u(lp(bp(nz(n),190,900),1300))*np.sin(np.pi/2*np.clip(t/.62,0,1))**1.6*np.where(t>.62,np.exp(-(t-.62)/.10),1); sc=u(bp(nz(n),500,2300))*(np.abs(lp(nz(n),38))**1.4); sc=u(sc)*np.exp(-((t-.46)/.2)**2); parts=[(br,0,.8),(sc,0,.35)]
    if os.path.exists(f): a=rd(f); i=max(0,int(np.argmax(np.convolve(a**2,np.ones(int(.5*SR)),'valid')))-int(.2*SR)); parts=[(u(hp(a[i:i+int(n*SR)],120))*1,0,.9),(br,0,.35)]
    save('raise',level(fade(room(mix(parts,n),.2,.1),.03,.2),-23))
def charge():   # recorded armored steps, five of them, closer and faster
    a=rd(D+'charge.mp3'); a=hp(a,110); st=[]
    for lo,hi in((.30,.62),(.88,1.12),(1.33,1.62)): q=a[int(lo*SR):int(hi*SR)]; q=q[onset(q,.25):][:int(.17*SR)]; st.append(fade(u(q),.002,.06))
    parts=[]
    for i,(x,g) in enumerate(((0,.40),(.135,.50),(.262,.64),(.382,.80),(.495,1.))): parts+=[(lp(st[(i*2)%3],2200+700*i),x,g),(low(.10,150-6*(i%2),.024),x,g*.4)]
    save('charge',level(fade(room(mix(parts,.70),.14,.1),o=.12),-20))
low=lambda n,f,d:np.sin(2*np.pi*f*T(n))*np.exp(-T(n)/d)
if __name__=='__main__': [f() for f in(king,cannon,fireball,ice,dagger,hitfire,hitblade,boom,chomp,shark,portal,magic,raise_,charge)]
