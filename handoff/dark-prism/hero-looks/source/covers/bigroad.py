import numpy as np;from PIL import Image;from scipy import ndimage as nd
A='/home/user/w/art/';R='/home/claude/devan707/prismchess/src/quests/frame/img/'
rd=lambda f:np.asarray(Image.open(f).convert('RGBA')).astype(float)
l=rd(R+'big-road.webp');e=rd(A+'b-empty.png');o=rd(A+'b-old.png')
old=nd.binary_dilation(abs(o-e).max(2)>2,iterations=5)
def pm(a): q=a.copy();q[...,:3]*=a[...,3:]/255;return q
L,E=pm(l),pm(e);box=np.zeros(old.shape,bool);box[455:760,95:420]=True
d=L-E;known=box&~old&(abs(d).max(2)<45);k=known.astype(float);bg=L.copy()
for c in range(4): bg[...,c][old]=(E[...,c]+nd.gaussian_filter(d[...,c]*k,9)/np.maximum(nd.gaussian_filter(k,9),1e-9))[old]
bg=bg.clip(0,255);bg[...,:3]=np.minimum(bg[...,:3],bg[...,3:])
hero=Image.new('RGBA',(760,760));p=Image.open(A+'hero.png').convert('RGBA').resize((270,270),Image.LANCZOS);hero.paste(p,(120,475));h=pm(np.asarray(hero).astype(float))
r=h+bg*(1-h[...,3:]/255)
arch=Image.new('RGBA',(760,760));q=Image.open(A+'princess.png').convert('RGBA').resize((270,270),Image.LANCZOS);arch.paste(q,(375,475));m=np.asarray(arch)[...,3:]/255.
r=r*(1-m)+L*m
out=r.copy();out[...,:3]=r[...,:3]/np.maximum(r[...,3:]/255,1e-6);same=~old&(h[...,3]==0);out[same]=l[same]
Image.fromarray(out.round().clip(0,255).astype('uint8')).save(A+'big-road.png')
