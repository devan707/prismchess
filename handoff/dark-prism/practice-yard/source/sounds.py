# The practice yard's own sounds, made by script like the others (light-rise, torch-out, memory). python3 -I sounds.py OUT
import numpy as np, sys, wave, subprocess
SR=44100; OUT=sys.argv[1]; rng=np.random.default_rng(7)
def save(name,x,peak):
    x=x/np.max(np.abs(x))*peak; w=wave.open(f'{OUT}/{name}.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{OUT}/{name}.wav','-ac','1','-b:a','80k',f'{OUT}/{name}.mp3'],check=True)
def band(n,lo,hi,seed):
    f=np.fft.rfft(np.random.default_rng(seed).normal(0,1,n)); q=np.fft.rfftfreq(n,1/SR); f*=np.exp(-((np.log(np.maximum(q,1)/np.sqrt(lo*hi)))/(np.log(hi/lo)/2))**2); y=np.fft.irfft(f,n); return y/np.max(np.abs(y))
# Two blades: a hard click, then the ring of steel, partials that don't line up and die at their own speed.
def clash(base,ring,dur,seed):
    n=int(SR*dur); t=np.arange(n)/SR; r=np.random.default_rng(seed); y=np.zeros(n)
    for k,a in zip((1,1.47,2.09,2.56,3.39,4.08,5.2,6.3),(1,.9,.8,.7,.55,.4,.3,.2)):
        f=base*k*(1+r.normal(0,.008)); y+=a*np.sin(2*np.pi*f*t+r.uniform(0,6))*np.exp(-t/(ring/(.6+k*.35))); y+=a*.5*np.sin(2*np.pi*f*1.006*t)*np.exp(-t/(ring/(.6+k*.4)))
    y*=1-np.exp(-t/.0006); y+=band(n,2500,9000,seed)*np.exp(-t/.012)*3.2+band(n,180,700,seed+1)*np.exp(-t/.03)*1.6; return y*np.minimum(1,(dur-t)/.05)
save('clash',clash(1180,.42,.95,3),.86); save('clash-soft',clash(1420,.24,.6,5),.7)
# Birds over the yard: three voices, each with its own little song, far apart. It loops, so nothing sounds at either end.
n=int(SR*11); y=np.zeros(n)
def chirp(at,f0,f1,d,a,wob=0):
    t=np.arange(int(SR*d))/SR; f=f0+(f1-f0)*(t/d)+wob*np.sin(2*np.pi*28*t); s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*t/d)**1.4*a; i=int(at*SR); y[i:i+len(s)]+=s
for at,k in ((.5,0),(4.1,0),(7.7,0)):
    for j in range(5): chirp(at+j*.17,3700+j*60,4600-j*90,.085,.5)
for at in (2.2,6.1,9.5):
    chirp(at,2900,3500,.16,.42); chirp(at+.24,3500,2600,.22,.42); chirp(at+.55,2700,3100,.13,.3)
for at in (3.2,5.5,8.7):
    for j in range(9): chirp(at+j*.062,5200,5700,.045,.2,120)
d=int(.043*SR); wet=y.copy()
for k,g in ((1,.32),(2.7,.2),(5.1,.12)): s=int(d*k); wet[s:]+=y[:-s]*g
air=band(n,300,1400,9); air*=.030; e=np.minimum(1,np.minimum(np.arange(n),np.arange(n)[::-1])/(SR*.25)); save('birds',(wet+air)*e,.5)
# The light goes: a breath of cold wind that falls away, with something very low under it.
n=int(SR*3.6); t=np.arange(n)/SR; w=np.zeros(n)
for i in range(6): c=900*2**(-i*.55); w+=band(n,c*.7,c*1.4,20+i)*np.exp(-((t-.35-i*.42)/.55)**2)*(1+.1*i)
low=np.sin(2*np.pi*np.cumsum(66-14*t/3.6)/SR)*np.sin(np.pi*np.clip(t/3.4,0,1))**1.5*.55; save('dusk',(w*.8+low)*np.minimum(1,(3.6-t)/.4),.75)
