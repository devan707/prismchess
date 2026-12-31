# post.py in.png out.png : light bloom, a hint of lens softness, grade, vignette, fine grain
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)/255; h,w=a.shape[:2]; k=w/1200
lin=a**2.2; l=lin.max(2,keepdims=True); hot=lin*np.clip((l-.50)/.45,0,1)
def bl(x,s): return np.dstack([nd.gaussian_filter(x[...,c],s) for c in range(3)])
b=.22*bl(hot,3*k)+.28*bl(hot,12*k)+.34*bl(hot,40*k)+.30*bl(hot,110*k); o=1-(1-lin)*(1-np.clip(b,0,1)); o=o**(1/2.2)
y,x=np.mgrid[0:h,0:w]; r=np.hypot((x/w-.5)*1.05,(y/h-.42)*.95); v=1-.62*np.clip((r-.24)/.42,0,1)**1.4; o*=v[...,None]
g=o.mean(2,keepdims=True); t=np.clip(o,0,1); t=t*t*(3-2*t)*.42+t*.58   # contrast
sh=np.clip(1-g*2.2,0,1); t=t*(1-sh*.10)+sh*.10*t*np.array([.72,.95,1.25]); L=t.mean(2,keepdims=True); t=L+(t-L)*1.10
rng=np.random.default_rng(3); t+=nd.gaussian_filter(rng.normal(0,1,(h,w)),.6*max(1,k))[...,None]*.012
Image.fromarray((np.clip(t,0,1)*255).round().astype('uint8')).save(sys.argv[2])
