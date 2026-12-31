from PIL import Image
import numpy as np
from scipy import ndimage as N
a=np.asarray(Image.open('dark0.png').convert('RGB')).astype(float);H,W=a.shape[:2]
hsv=a.max(2);bg=N.median_filter(a.mean(2),25)
s=(hsv>120)&(bg<30);s[:int(H*.36)]=0;s[int(H*.66):]=0;s[:,int(W*.275):int(W*.715)]=0
l,n=N.label(N.binary_dilation(s));o=a.copy();y,x=np.mgrid[0:H,0:W];k=0
for i in range(1,n+1):
    m=l==i;c=int(m.sum());cy,cx=N.center_of_mass(hsv*m)
    if not 6<=c<70 or 715<cx<760 and 510<cy<545:print('skip',round(cx),round(cy),c);continue
    k+=1;print(round(cx),round(cy),c,end=' | ');r=1.2*np.sqrt(c/3.14);d=(x-cx)**2+((y-cy)*1.35)**2
    o+=np.exp(-d/(2*(r*.6)**2))[...,None]*np.array([245,245,225])+.2*np.exp(-d/(2*(r*2.7)**2))[...,None]*np.array([130,135,110])
print(k);Image.fromarray(np.clip(o,0,255).astype('uint8')).save('r-dark.png')
