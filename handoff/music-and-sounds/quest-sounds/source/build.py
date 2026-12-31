"""Makes the new Dark Prism sounds out of CC0 recordings. python3 -I build.py  (reads ../../sfx, writes ../out/*.mp3)"""
import subprocess,glob,os,sys,numpy as np
from concurrent.futures import ThreadPoolExecutor
SR=44100; S='/root/work/sfx/'; V='/root/work/music/vcsl/'
def find(pat):
    r=[p for b in (S,V) for p in glob.glob(b+pat,recursive=True)]
    if not r: sys.exit('missing '+pat)
    return sorted(r)[0]
def load(pat,a=0,b=None,hp=0,lp=0,rate=1,no=0):
    fl=[f'asetrate={int(SR*rate)}',f'aresample={SR}'] if rate!=1 else []
    if hp: fl+=[f'highpass=f={hp}']
    if no: fl+=[f'bandreject=f={no}:width_type=h:w=90']*3
    if lp: fl+=[f'lowpass=f={lp}',f'lowpass=f={lp}']
    r=subprocess.run(['ffmpeg','-v','error','-i',find(pat),'-ac','1','-ar',str(SR)]+(['-af',','.join([f'aresample={SR}']+fl)] if fl else [])+['-f','f32le','-'],capture_output=True)
    x=np.frombuffer(r.stdout,np.float32).astype(float); x=x-x.mean(); x=x[int(a*SR):int(b*SR) if b else None].copy()
    f=min(len(x)//4,int(.004*SR)); x[:f]*=np.linspace(0,1,f); g=min(len(x)//3,int((.05 if b else .012)*SR)); x[-g:]*=np.linspace(1,0,g)**1.5
    return x/loud(x)          # every layer starts equally loud
def loud(x,w=.05):
    n=int(w*SR); e=np.convolve(x*x,np.ones(n)/n,'same'); return np.sqrt(e.max())+1e-9
def mix(length,*layers):
    y=np.zeros(int(length*SR))
    for t,g,x in layers:
        i=int(t*SR); n=min(len(x),len(y)-i); y[i:i+n]+=x[:n]*g
    n=int(.06*SR); y[-n:]*=np.linspace(1,0,n)**1.5; return y
def fade(x,i,o):
    x=x.copy(); a=int(i*SR); b=int(o*SR); x[:a]*=np.linspace(0,1,a)**1.5; x[-b:]*=np.linspace(1,0,b)**1.5; return x
R=lambda k,**o: load(f'**/bones_rattle/{k}.ogg',**o)
K='kenney*/**/'
def sword(): return mix(.42,(0,.38,load(K+'knife_slice_2.ogg',a=.02,b=.26,hp=500,lp=5200)),(.085,.8,load(K+'impact_punch_medium_001.ogg',hp=70)),(.085,.55,load('oga/**/wet_towel_on_body-04.flac',lp=3500)),(.09,.18,load(K+'impact_metal_medium_001.ogg')))
def arrow(): return mix(.34,(0,.8,load(K+'chop.ogg',a=.045,lp=4500,rate=.85)),(.004,.75,load(K+'impact_punch_medium_003.ogg',hp=80)),(.05,.2,load('oga/**/battle_sound_effects/swish_2.wav',a=.05,b=.2,hp=300)))
def shield(): return mix(.45,(0,.7,load(K+'impact_plank_medium_001.ogg',hp=90)),(0,.55,load('oga/**/impact.10.ogg',a=.2,b=.5,lp=2200)),(.002,.4,load(K+'impact_metal_medium_004.ogg',lp=2500)))
def bite(): return mix(.5,(0,.7,load(K+'impact_punch_medium_002.ogg',hp=90)),(0,.6,load('oga/**/Deep Break 9.wav',a=.09,b=.4)),(.03,.4,load(K+'chop.ogg',a=.045,lp=3000,rate=.7)),(.05,.3,load('oga/**/wet_towel_on_body-05.flac',a=.05,lp=3000)))
def rise(): return mix(1.15,(0,.55,load(K+'impact_mining_002.ogg',hp=60,rate=.9)),(.05,.7,load('oga/**/bones-2.ogg',a=.07,b=1.02,lp=6000,rate=.9,no=873)),*[(t,g,R(k,lp=6000,rate=.85)) for t,g,k in ((.12,.3,4),(.25,.35,1),(.36,.4,8),(.5,.45,0),(.6,.4,2),(.74,.5,9))])
def fall(): return mix(.85,(0,.75,load('oga/**/Deep Break 8.wav',a=.1,b=.6,hp=90)),(.03,.4,load(K+'impact_punch_medium_000.ogg',hp=70)),*[(t,g,R(k,lp=6000,rate=.9)) for t,g,k in ((.1,.6,0),(.17,.5,3),(.25,.55,8),(.33,.4,1),(.44,.35,4),(.56,.25,7),(.66,.18,9))])
def gate(): return mix(.8,(0,.42,load('oga/**/winch - Marker #7.wav',a=.03,b=.55,hp=150,lp=2600)),(.44,.8,load(K+'impact_plate_heavy_002.ogg',hp=70,lp=1800)),(.44,.55,load(K+'impact_plank_medium_004.ogg',hp=80)))
def chain(): return mix(1.55,(0,.6,load('oga/**/winch - Marker #5.wav',a=.1,b=1.3,lp=4500)),(.08,.22,load('oga/**/chain_03.ogg',lp=6000,rate=.8)),(1.0,.85,load(K+'impact_mining_003.ogg',hp=60)),(1.0,.5,load(K+'impact_plate_heavy_000.ogg',lp=2200)))
def key(): return mix(.75,(0,.6,load('oga/**/keys_03.ogg',lp=7000)),(.27,.7,load('oga/**/keys_02.ogg',lp=6000)),(.0,.15,load(K+'cloth_belt_2.ogg',a=.06,b=.4)))
def gear(): return mix(.62,(0,.45,load(K+'drop_leather.ogg',hp=90)),(.06,.6,load('oga/**/chainmail1.wav',a=.02,b=.4,lp=6000)),(.22,.45,load('oga/**/metal_hit_03.ogg',a=.02,lp=4500)))
def torch(): return mix(1.05,(0,.8,load('oga/**/ignite.ogg',a=.33,b=.95,hp=90)),(.02,.35,load('oga/**/flare-ignition/ignition.flac',a=0,b=.7,hp=150,lp=4500)),(.1,.42,fade(load('oga/**/SFX/Flame.ogg',a=.5,b=1.4,hp=150),.12,.6)))
def fire(): return mix(1.5,(0,.8,fade(load('oga/**/SFX/Flame.ogg',a=1.2,b=2.7,hp=130),.12,.8)),(0,.4,load('oga/**/ignition.flac',a=0,b=1.1,hp=150,lp=5000)),*[(t,g,R(k,lp=5000)) for t,g,k in ((.2,.25,3),(.42,.3,6),(.55,.2,7),(.81,.25,5),(1.02,.16,3))])
def spotted(): return mix(.8,(0,.45,load('oga/**/armor-light.wav',lp=5000)),(.13,.7,load('Membranophones/Struck Membranophones/Frame Drum/HDrumL_HitMuted_v3_rr1_Sum.wav',b=.35,hp=90)),(.13,.6,load('Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_v3_rr1_Sum.wav',b=.35,hp=200)),(.36,.6,load('Membranophones/Struck Membranophones/Frame Drum/HDrumS_HitMuted_v3_rr2_Sum.wav',b=.42,hp=200,rate=.89)),(.36,.8,load('Membranophones/Struck Membranophones/Frame Drum/HDrumL_HitMuted_v3_rr2_Sum.wav',b=.42,hp=90,rate=.89)))
ALL=dict(sword_hit=sword,arrow_hit=arrow,shield_block=shield,hound_bite=bite,bones_rise=rise,bones_fall=fall,gate=gate,chain=chain,key=key,gear=gear,torch_lit=torch,fire=fire,spotted=spotted)
def one(k):
    y=ALL[k](); y=y/loud(y,.1)*.24; p=abs(y).max(); y=np.tanh(y/.8)*.8 if p>.75 else y      # as loud as the game's own, peaks rounded off
    n=k.replace('_','-'); o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../out',n+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','96k',o],input=y.astype(np.float32).tobytes()); return n
if __name__=='__main__':
    ks=[k.replace('-','_') for k in sys.argv[1:]] or list(ALL)
    with ThreadPoolExecutor(8) as e: print(*e.map(one,ks))
