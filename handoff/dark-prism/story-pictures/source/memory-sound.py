# One soft breath of sound for a look back: air that swells, and a high fifth far away. Made from nothing, no recordings.
import numpy as np, wave
sr=44100; n=int(sr*2.4); t=np.arange(n)/sr; r=np.random.default_rng(7)
def env(a,b,c): return np.clip(t/a,0,1)**1.6*np.where(t<b,1,np.exp(-(t-b)/c))
noise=r.standard_normal(n); f=np.fft.rfft(noise); fr=np.fft.rfftfreq(n,1/sr)
air=np.fft.irfft(f*np.exp(-((np.log2(np.maximum(fr,1)/620))**2)/.9),n); air/=abs(air).max()
bell=sum(a*np.sin(2*np.pi*h*t+p)*(1+.12*np.sin(2*np.pi*.9*t+p)) for h,a,p in[(440,.5,0),(659.26,.42,1),(880.9,.2,2),(1318.5,.1,3)])
x=air*env(.7,.8,.42)*.55+bell/1.2*env(.55,.7,.5)*.3
L=x; R=np.roll(x,int(.011*sr)); y=np.stack([L,R],1); d=np.zeros_like(y)
for k,g in[(.13,.35),(.29,.22),(.47,.13)]: d[int(k*sr):]+=g*y[:-int(k*sr)]
y+=d; y[-int(.25*sr):]*=np.linspace(1,0,int(.25*sr))[:,None]; y*=.42/abs(y).max()
w=wave.open('/home/claude/sound/memory.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y*32767).astype('<i2').tobytes())
