"""The sword of light: today's Warrior with his sword, its blade lit up, for The Castle. python3 -I glow.py big-war-sword.webp OUTDIR"""
import sys,numpy as np;from PIL import Image;from scipy import ndimage as nd
i=Image.open(sys.argv[1]).convert('RGBA');a=np.asarray(i).astype(float);h,w=a.shape[:2];Y,X=np.mgrid[0:h,0:w]
lab,_=nd.label((a[...,:3].max(2)>70)&(a[...,3]>200)&(X<125)&(Y<302));blade=lab==lab[180,75]
hard=blade.astype(float);soft=nd.gaussian_filter(hard,.8)
edge=np.minimum(np.minimum(X,Y),np.minimum(w-1-X,h-1-Y));ramp=np.clip(edge/16,0,1)
def layer(c,al): return np.dstack([np.full((h,w),v,float) for v in c]+[np.clip(al,0,1)*255])
def over(t,b):
    ta,ba=t[...,3:]/255,b[...,3:]/255;o=ta+ba*(1-ta);return np.dstack([(t[...,:3]*ta+b[...,:3]*ba*(1-ta))/np.maximum(o,1e-6),o*255])
g=lambda s,k:nd.gaussian_filter(nd.binary_dilation(blade,iterations=5).astype(float),s)*k*ramp
halo=over(layer((255,236,160),g(6,1.5)),layer((255,196,60),g(19,2.1)))
# the blade: white down the middle, pale gold at its edges, instead of steel and shadow
d=nd.distance_transform_edt(blade);t=np.clip(d/9,0,1)[...,None];col=np.array((255,226,120.))*(1-t)+np.array((255,255,246.))*t
b=a.copy();b[...,:3]=b[...,:3]*(1-soft[...,None])+col*soft[...,None]
# its outline turns from black to deep gold, so the light reads at board size
ring=nd.gaussian_filter(((nd.distance_transform_edt(~blade)<19)&~blade&(a[...,:3].max(2)<80)&(Y<300)).astype(float),.7)[...,None]*(a[...,3:]>0)
b[...,:3]=b[...,:3]*(1-.85*ring)+np.array((222,150,24.))*.85*ring
out=over(b,halo)
# a breath of the same light on the side of him that faces the sword
near=nd.gaussian_filter(hard,34);near=near/near.max()*(X>120)*(a[...,:3].min(2)>120);out[...,:3]+= (np.array((255,214,110.))-out[...,:3])*(near*.75)[...,None]
im=Image.fromarray(out.round().clip(0,255).astype('uint8'))
for n,s in (('big-war-sword-of-light',440),('war-sword-of-light',132)):
    q=im.resize((s,s),Image.LANCZOS);q.save(f'{sys.argv[2]}/{n}.png');q.save(f'{sys.argv[2]}/{n}.webp',quality=90,method=6)
