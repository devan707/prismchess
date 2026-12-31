from PIL import Image
import numpy as np
from scipy import ndimage as N
a=np.asarray(Image.open('/tmp/claude-tool-results/e3c20812-9ad5-5ad7-9c56-118eed3cd9f1/mcp-claude-in-chrome-blob-1798528739209-xajnwi-e0781255.png').convert('RGB')).astype(float);H,W=a.shape[:2]
y,x=np.mgrid[0:H,0:W].astype(float)
v=a.max(2);bg=N.median_filter(a.mean(2),25)
s=(v>105)&(v-bg>62)&(a[...,2]>=a[...,0]);s[:int(H*.33)]=0;s[int(H*.50):]=0
s[:,300:425]=0;s[(y>470)&(x>470)&(x<690)&~((y<535)&(x<497))]=0
s[np.abs((y-435)-(x-108)*1.55)<16]=0        # the sword
s[(x>765)&(x<845)&(y>520)&(y<585)]=0         # her hand and the arrow
l,n=N.label(N.binary_dilation(s));eyes=[]
for i in range(1,n+1):
    m=l==i;c=int(m.sum());cy,cx=N.center_of_mass(v*m)
    if 5<=c<80:eyes.append((round(cx),round(cy),c))
bad=[(623,453),(632,459),(435,496),(298,530),(463,549),(713,556),(741,556),(288,596)]
eyes=[e for e in eyes if (e[0],e[1]) not in bad];print(len(eyes))
# darker: the torch is out. the two keep a little more than the place around them
hero=np.exp(-(((x-520)/300)**2+((y-640)/330)**2)**2)
k=.54+.40*hero;k*=1-.35*np.clip((y/H-.70)/.3,0,1)
g=a.mean(2,keepdims=True);o=(g+(a-g)*.8)*k[...,None]*np.array([.90,.97,1.06])
for cx,cy,c in eyes:
    r=1.2*np.sqrt(c/3.14);d=(x-cx)**2+((y-cy)*1.3)**2
    o+=np.exp(-d/(2*(r*.62)**2))[...,None]*np.array([225,245,240])+.17*np.exp(-d/(2*(r*2.6)**2))[...,None]*np.array([90,135,130])
Image.fromarray(np.clip(o,0,255).astype('uint8')).save('r-dark.png')
