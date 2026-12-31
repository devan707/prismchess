# sfx.py : trims, softens and evens out the sounds; writes sounds/first-batch/*.mp3
import sys,os,subprocess,numpy as np; from env import rd; from scipy import signal as sg
SR=44100; D='/home/user/pc/snd/'; O='/mnt/project-files/ludo-prism-chess/sounds/first-batch/'; os.makedirs(O,exist_ok=True)
def onset(a,th=.12,pre=.006): p=np.abs(a); i=np.argmax(p>th*p.max()); return max(0,int(i-pre*SR))
def cut(a,t0,t1): return a[int(t0*SR):int(t1*SR)].copy()
def lp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'low',fs=SR,output='sos'),a)
def hp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),a)
def fade(a,i=.003,o=.06): n=int(i*SR); m=min(int(o*SR),len(a)); a=a.copy(); a[:n]*=np.linspace(0,1,n); a[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2; return a
def room(a,t=.18,mix=.10,seed=1):   # a trace of a small wooden room so dry hits don't stop dead
    n=int(t*3*SR); r=np.random.default_rng(seed).normal(size=n)*np.exp(-np.arange(n)/(t/3*SR)); r=lp(hp(r,250),3200); r/=np.sqrt((r**2).sum()); w=sg.fftconvolve(a,r)[:len(a)+int(t*SR)]; b=np.zeros(len(w)); b[:len(a)]=a; return b+w*mix
def level(a,db,peak=.80):   # loudest 60 ms at db
    w=int(.06*SR); e=np.sqrt(np.convolve(a**2,np.ones(w)/w,'same').max()); a=a*10**(db/20)/e; m=np.abs(a).max()
    if m>peak: a=np.tanh(a/m*1.3)/np.tanh(1.3)*peak if m>peak*1.6 else a*peak/m
    return a
def mix(parts,n):
    b=np.zeros(int(n*SR))
    for a,t,g in parts: i=int(t*SR); m=min(len(a),len(b)-i); b[i:i+m]+=a[:m]*g
    return b
def save(n,a):
    a=np.asarray(a,np.float32); p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k',O+n+'.mp3'],input=a.tobytes()); print(n,round(len(a)/SR,2),'s',os.path.getsize(O+n+'.mp3')//1000,'KB')
if __name__=='__main__':
    a=rd(D+'move1.mp3')[:int(.55*SR)]; a=a[onset(a):]; t1=a[:int(.24*SR)]
    b=rd(D+'move2.mp3'); s=b[int(.66*SR):int(.80*SR)]; s=s[onset(s):]; h=b[int(1.13*SR):]; h=h[onset(h):]
    c=rd(D+'capture.mp3'); k=c[int(1.06*SR):]; k=k[onset(k):]; k1=c[int(.62*SR):int(.72*SR)]; k1=k1[onset(k1):]; k2=c[int(.74*SR):int(.88*SR)]; k2=k2[onset(k2):]
    low=lambda n,f,d:np.sin(2*np.pi*f*np.arange(int(n*SR))/SR)*np.exp(-np.arange(int(n*SR))/(d*SR))
    unit=lambda x:x/np.abs(x).max()
    save('move',level(fade(room(lp(mix([(unit(t1),0,1),(low(.12,165,.022),0,.32)],.24),4200),.10,.10),o=.09),-25))
    save('move-soft',level(fade(room(lp(mix([(unit(h),0,1),(low(.12,150,.022),0,.35)],.22),3600),.10,.10),o=.09),-26))
    save('capture',level(fade(room(lp(mix([(unit(k),0,1),(low(.16,120,.03),0,.35),(unit(k2),.115,.34),(unit(k1),.205,.20),(unit(s),.275,.10)],.40),5200),.12,.12),o=.12),-21))
    q=rd(D+'launch-boulder.mp3'); q=q[onset(q,.05):]; save('launch-boulder',level(fade(room(hp(q,45),.2,.16),o=.18),-19))
    q=rd(D+'hit-arrow.mp3'); q=q[int(.50*SR):]; q=q[onset(q,.2):]; save('hit-arrow',level(fade(room(hp(q,60),.10,.10),o=.12),-21))

    # bowstring: the recorded snap, a low string note under it, then a thin breath of air
    r=np.random.default_rng(12); q=rd(D+'bow.mp3'); q=unit(q[onset(q,.2):]); n=int(.34*SR); t=np.arange(n)/SR
    tw=np.sin(2*np.pi*(96*t+22*.03*(1-np.exp(-t/.03))))*np.exp(-t/.045)+.35*np.sin(2*np.pi*203*t)*np.exp(-t/.028)
    ns=r.normal(size=n); air=np.zeros(n)
    for i in range(0,n,256):
        f=900+2600*np.exp(-((i/SR-.09)/.07)**2); seg=ns[max(0,i-2048):i+256]; air[i:i+256]=sg.sosfilt(sg.butter(2,[f*.7,f*1.35],'band',fs=SR,output='sos'),seg)[-len(air[i:i+256]):]
    air=air/np.abs(air).max()*np.exp(-((t-.085)/.055)**2)
    save('launch-arrow',level(fade(room(mix([(q,0,.55),(tw,0,.75),(air,.0,.42)],.34),.08,.08),o=.12),-22))
    # heavy stone: the recorded thud, a low body, then a few small stones settling
    r=np.random.default_rng(31); q=rd(D+'heavy.mp3'); q=q[onset(q,.2):][:int(.30*SR)]; q=unit(q); bits=[(q,0,1),(low(.30,95,.05),0,.22)]
    for i,(tt,g) in enumerate(((.13,.20),(.19,.13),(.27,.16),(.33,.08),(.41,.09),(.50,.05),(.58,.03))):
        s_=unit([k1,k2,s][i%3]); f=1-.25*r.random(); s_=np.interp(np.arange(0,len(s_)-1,f),np.arange(len(s_)),s_); bits.append((lp(s_,2600),tt+r.random()*.015,g*3.2))
    save('hit-stone',level(fade(room(mix(bits,.72),.22,.16),o=.2),-19))
