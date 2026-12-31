# synth2.py : fire breath and lightning built from shaped noise (kept unless a recorded take is better)
from sfx import *
r=np.random.default_rng(77); T=lambda n:np.arange(int(n*SR))/SR; nz=lambda n:r.normal(size=int(n*SR)); u=lambda x:x/np.abs(x).max()
n=.95; t=T(n); env=np.minimum(1,t/.018)*np.exp(-np.maximum(0,t-.16)/.24); flick=1+.45*u(lp(nz(n),14))+.22*u(lp(nz(n),45)); body=u(lp(hp(nz(n),90),620)); mid=u(sg.sosfilt(sg.butter(2,[500,1900],'band',fs=SR,output='sos'),nz(n)))*np.exp(-t/.33); air=u(lp(hp(nz(n),2200),6000))*np.exp(-t/.16)
pop=np.zeros(len(t)); 
for k in range(16): i=int(r.uniform(.05,.75)*SR); L=int(.004*SR); pop[i:i+L]+=r.normal(size=L)*np.exp(-np.arange(L)/(.0010*SR))*r.uniform(.2,1)
save('fire-breath',level(fade(room((body*1.0+mid*.55+air*.14)*env*flick+lp(u(pop),4200)*.16*env,.2,.10),o=.25),-22))
n=.85; t=T(n); crack=np.zeros(len(t))
for tt,g,d in((.004,1,.010),(.021,.55,.014),(.043,.75,.020),(.085,.35,.030),(.14,.18,.05)): i=int(tt*SR); m=len(t)-i; crack[i:]+=r.normal(size=m)*np.exp(-np.arange(m)/(d*SR))*g
crack=u(lp(hp(crack,420),5600)); rum=u(lp(hp(nz(n),70),260))*np.minimum(1,t/.05)*np.exp(-np.maximum(0,t-.08)/.22)*(1+.4*u(lp(nz(n),9)))
save('lightning',level(fade(room(crack*.8+rum*.5,.28,.16),o=.26),-20))
# the recorded dragon breath carries the front, the built one the fading tail (small phone speakers can't play the deepest part)
n=.95; t=T(n); d_=rd(D+'drag.mp3'); d_=fade(hp(d_[onset(d_,.1):],130),.004,.15); d_/=np.abs(d_).max(); q=u((body[:len(t)] if len(body)>=len(t) else body)*env[:len(t)]*flick[:len(t)]+0) if 0 else None
r=np.random.default_rng(78); nz=lambda n:r.normal(size=int(n*SR)); tail=u(lp(hp(nz(n),160),900))*np.minimum(1,t/.10)*np.exp(-np.maximum(0,t-.22)/.22)*(1+.4*u(lp(nz(n),16))); mid=u(sg.sosfilt(sg.butter(2,[500,2100],'band',fs=SR,output='sos'),nz(n)))*np.minimum(1,t/.02)*np.exp(-t/.24)
save('fire-breath',level(fade(room(mix([(d_,0,1.),(tail,0,.42),(mid,0,.20)],n),.2,.10),o=.25),-22))

# lightning: the recorded strike, cut before its long tail
q=rd(D+'light.mp3'); q=q[onset(q,.15):][:int(.95*SR)]; save('lightning',level(fade(room(hp(q,70),.2,.10),o=.45),-20))
