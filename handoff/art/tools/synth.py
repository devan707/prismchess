# synth.py : glass and bell sounds built from their ringing tones, plus the two music loops
from sfx import *
def modal(f0,part,n,det=0,seed=0,strike=.0008):
    r=np.random.default_rng(seed); t=np.arange(int(n*SR))/SR; o=0
    for m,g,d in part: f=f0*m*(1+r.normal()*det); o=o+g*np.sin(2*np.pi*f*t+r.uniform(0,.4))*np.exp(-t/d)
    k=np.minimum(1,t/strike); nz=lp(hp(r.normal(size=len(t)),2500),9000)*np.exp(-t/.0025)*.10; return o*k+nz
GL=[(1,1,.22),(2.32,.42,.13),(4.25,.20,.07),(6.63,.09,.04)]       # a small wine glass
BE=[(1,1,.42),(2.0,.30,.30),(2.76,.38,.22),(5.40,.14,.10)]        # a low soft bell tap
save('check',level(fade(room(lp(modal(392,BE,.62,.001,2),3600),.25,.10),o=.30),-25))
r=np.random.default_rng(5); save('sparkle',level(fade(room(mix([(modal(f,[(m,g,d*.45) for m,g,d in GL],.30,.004,i),t,g2) for i,(f,t,g2) in enumerate(((2093,0,.8),(2637,.075,.55),(3136,.165,.42),(2349,.25,.28),(3520,.33,.18)))],.62),.22,.12),o=.2),-29))
br=lp(hp(np.random.default_rng(9).normal(size=int(.6*SR)),1800),6500)*np.exp(-np.arange(int(.6*SR))/(.11*SR)); br/=np.abs(br).max()
save('hit-magic',level(fade(room(mix([(modal(1175,GL,.6,.003,3),0,1),(modal(1568,GL,.5,.003,4),.028,.6),(modal(2217,[(m,g,d*.5) for m,g,d in GL],.4,.004,6),.06,.35),(br,0,.10)],.58),.25,.14),o=.24),-26))
import subprocess
for s,n in(('s3','music-1-felt-piano'),('s2','music-2-harp-and-strings')):
    f=D+s+'.mp3'; a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar','44100','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
    e=np.sqrt((a[:len(a)//SR*SR].reshape(-1,SR,2)**2).mean((1,2))); print(n,'level each 5 s',(e[::5]*100).round(1).tolist())
    q=np.where(e>.006)[0]; a=a[int(q[0]*SR):int((q[-1]+1)*SR)]; x=int(4*SR); w=np.linspace(0,1,x)[:,None]; b=a[x:].copy(); b[-x:]=a[-x:]*np.cos(w*np.pi/2)+a[:x]*np.sin(w*np.pi/2)   # the end melts into the start
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','44100','-ac','2','-i','-','-af','loudnorm=I=-22:TP=-3:LRA=11','-ar','44100','-c:a','libmp3lame','-b:a','112k',O+n+'.mp3'],input=b.tobytes()); print(len(b)/SR,os.path.getsize(O+n+'.mp3')/1e6)
