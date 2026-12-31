# python3 -I grows.py out.webp : the strip of 24 masks by which the skull grows over the king's face (tale-look-turning-grows)
import sys;from PIL import Image,ImageFilter;import numpy as np
W,H,N=216,270,24;S=1080/W;r=np.random.default_rng(7)
y,x=np.mgrid[0:H,0:W]*S
def noise(c):
    a=Image.fromarray((r.random((max(2,H//c),max(2,W//c)))*255).astype('uint8')).resize((W,H),Image.BICUBIC);return np.asarray(a)/255-.5
n=noise(30)*.5+noise(13)*.3+noise(5)*.2
# from the temple, sharp fingers along the noise; the smoke behind his head comes along slowly
face=np.hypot((x-335)/370,(y-520)/430)+n*.55
smoke=np.hypot((x-300)/520,(y-520)/520)*.55+.1+n*.2
t=np.where(x<330,smoke,face);t=np.asarray(Image.fromarray((np.clip(t,0,1.6)/1.6*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8)))/255*1.6
strip=np.zeros((H,W*N),'uint8')
for i in range(N):
    e=i/(N-1);go=-.12+(1.62+.12)*e**1.15
    a=np.clip((go-t)/.09+.5,0,1);a=a*a*(3-2*a)
    if i==0:a[:]=0
    if i==N-1:a[:]=1
    strip[:,i*W:(i+1)*W]=a*255
im=Image.new('RGBA',(W*N,H),(0,0,0,0));im.putalpha(Image.fromarray(strip));im.save(sys.argv[1],lossless=False,quality=60,alpha_quality=70,method=6)
