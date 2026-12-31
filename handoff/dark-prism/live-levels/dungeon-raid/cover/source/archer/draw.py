# board pictures from the passes: marble fill, black drawn lines, thick outline. Same look as the game's marble set.
import numpy as np; from PIL import Image; from scipy import ndimage as nd
import sys
N,P,A=[np.load(f'archer/{k}.npy') for k in('nrm','pos','ao')]; M=N[...,3]>.5; S=len(M)
n=N[...,:3]*2-1; depth=P[...,1]; depth=np.where(M,depth,99.); ao=np.clip(A[...,0],0,1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def lines(r,jump,crease):
    e=np.zeros((S,S),bool); big=nd.maximum_filter(np.where(M,depth,-99),size=3); small=nd.minimum_filter(np.where(M,depth,99),size=3); e|=M&(big-small>jump)
    ns=np.dstack([nd.gaussian_filter(np.where(M,n[...,i],0),2.2) for i in range(3)]); g=np.sqrt(sum(nd.sobel(ns[...,i],0)**2+nd.sobel(ns[...,i],1)**2 for i in range(3)))/8; e|=M&(g>crease)&(nd.distance_transform_edt(M)>6)
    lab,c=nd.label(e,np.ones((3,3))); sz=nd.sum(e,lab,range(1,c+1)); e=np.isin(lab,1+np.nonzero(sz>70)[0])
    return nd.gaussian_filter(np.clip(r+.5-nd.distance_transform_edt(~e),0,1),.8)
def fill(kind):
    L=np.array([-.46,-.62,.63]); L/=np.linalg.norm(L); sh=np.clip((n*L).sum(2),-1,1); lit=.70+.30*ss(-.25,.75,sh); v=lit*(.62+.38*ss(.25,.85,ao)); h=np.clip((n*np.array([-.25,-.86,.44])).sum(2),0,1)**40*.10
    rng=np.random.default_rng(5); q=nd.zoom(rng.normal(0,1,(9,9)),S/9,order=3)[:S,:S]+.45*nd.zoom(rng.normal(0,1,(26,26)),S/26,order=3)[:S,:S]; vein=np.exp(-(q/.020)**2)*.22
    if kind=='white': return np.clip(v+h-vein,0,1)[...,None]*np.array([.985,.985,.99])
    b=.055+.20*(v-.45)+h*1.6+vein*.55; return np.clip(b,0,1)[...,None]*np.array([.98,1.,1.12])
def make(kind,r,outer,jump,crease,size,name,pad=2):
    c=fill(kind); ln=lines(r,jump,crease)[...,None]; ink=np.array([.03,.043,.058]) if kind=='white' else np.array([.80,.84,.89]); c=c*(1-ln)+ink*ln
    d=nd.distance_transform_edt(~M); a=np.clip(outer+.5-d,0,1); m=M.astype(float)[...,None]; c=c*m+ink*(1-m)
    if kind=='black':  # dark edge outside the silver one
        a2=np.clip(outer*1.7+.5-d,0,1); c=np.where((a[...,None]>.5),c,np.array([.03,.04,.06])); a=a2
    im=Image.fromarray((np.dstack([np.clip(c,0,1),a])*255).round().astype('uint8')); im=im.crop(im.getchannel('A').getbbox()); w=max(im.size); q=Image.new('RGBA',(w,w)); q.paste(im,((w-im.width)//2,w-im.height)); q=q.resize((size,size),Image.LANCZOS); q.save(f'archer/{name}.png'); return q
def undead(a):
    r,g,b,al=a.split(); return Image.merge('RGBA',(r.point(lambda v:int(v*.62)),g.point(lambda v:min(255,int(v*1.02+16))),b.point(lambda v:int(v*.72)),al))
big=make('white',5.5,17,.045,.075,440,'big-arc'); s=make('white',8,26,.07,.13,132,'arc'); u=undead(make('black',7,17,.07,.13,132,'uarc')); u.save('archer/uarc.png'); make('white',5.5,17,.045,.075,768,'archer-large')
I='/mnt/project-files/prism-chess-1.3/dungeon/page/img/'; o=lambda f:Image.open(f).convert('RGBA')
W=Image.new('RGBA',(1500,640),(38,48,52,255)); x=10
for q in(big,o(I+'big-war.webp'),o(I+'big-wiz.webp')): W.alpha_composite(q.resize((400,400)),(x,10)); x+=420
y=430
for j,z in enumerate((33,48,96)):
    x=10+[0,330,760][j]
    for k,p in enumerate(('arc','war','wiz','uarc')):
        q=o(f'archer/{p}.png') if 'arc' in p else o(I+p+'.webp'); t=o(I+('light' if k%2 else 'dark')+'.webp').resize((z,z)); W.alpha_composite(t,(x,y)); e=int(z*.92); W.alpha_composite(q.resize((e,e),Image.LANCZOS),(x+(z-e)//2,y+(z-e)//2)); x+=z+6
W.convert('RGB').save('m.png')
