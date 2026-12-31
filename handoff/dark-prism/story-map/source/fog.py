import numpy as np, sys
from PIL import Image
# a soft bank of fog, see-through at every edge, that also wraps sideways so it can drift
W,H=900,420; r=np.random.RandomState(4)
def n(cx,cy):
    g=r.rand(cx,cy+1); x=np.arange(W)/W*cx; y=np.arange(H)/H*(cy-1e-6); i=x.astype(int); j=y.astype(int); a=x-i; b=y-j; a=a*a*(3-2*a); b=b*b*(3-2*b)
    return ((g[i%cx][:,j]*(1-a)[:,None]+g[(i+1)%cx][:,j]*a[:,None])*(1-b)+(g[i%cx][:,j+1]*(1-a)[:,None]+g[(i+1)%cx][:,j+1]*a[:,None])*b).T
f=sum(n(3*2**k,2*2**k)*.58**k for k in range(6)); f=(f-f.min())/(f.max()-f.min())
y=np.linspace(-1,1,H)[:,None]; e=np.clip(1-np.abs(y)**2.2,0,1); d=np.clip((f*.75+.34+(e-1)*1.1),0,1); d=d*d*(3-2*d)
c=np.stack([52+f*92,62+f*96,84+f*100],-1); Image.fromarray(np.dstack([c,d*255]).clip(0,255).astype('uint8')).save(sys.argv[1])
