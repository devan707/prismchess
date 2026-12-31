import numpy as np;from PIL import Image;from scipy import ndimage as nd;from scipy.optimize import minimize
A='/home/user/w/art/';R='/home/claude/devan707/prismchess/src/';H='/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/'
P=Image.open(H+'big-hero-grayhair.png').convert('RGBA');bb=P.getchannel('A').point(lambda v:255*(v>128)).getbbox();print('piece box',bb)
def cell(live,box,vb,hb,old,cx,foot,basew,name):
    l=np.asarray(Image.open(R+live).convert('RGBA')).astype(float);h,w=l.shape[:2];x0,y0,x1,y1=box
    bars=np.zeros((h,w),bool)
    for a,c in vb: bars[y0:y1,a:c]=True
    for a,c in hb: bars[a:c,x0:x1]=True
    zone=np.zeros((h,w),bool);zone[y0:y1,x0:x1]=True
    hole=np.zeros((h,w),bool);hole[old[1]:old[3],old[0]:old[2]]=True
    known=zone&~hole&~bars;ys,xs=np.where(known);v=l[ys,xs,:3];ar=(y1-y0)/(x1-x0)
    def rr(p,x,y): return np.sqrt((x-p[0])**2+((y-p[1])/p[2])**2)
    def cost(p):
        r=rr(p,xs,ys);b=(r/2).astype(int);n=np.maximum(np.bincount(b),1);t=0
        for c in range(3): m=np.bincount(b,v[:,c])/n;t+=((v[:,c]-m[b])**2).mean()
        return t
    best=min((minimize(cost,(xc,yc,ar),method='Nelder-Mead') for xc in ((x0+x1)/2,) for yc in (y0+(y1-y0)*.55,y0+(y1-y0)*.65)),key=lambda q:q.fun);p=best.x;print(name,'fit',p.round(2),'rms',best.fun**.5)
    r=rr(p,xs,ys);b=(r/2).astype(int);n=np.bincount(b);k=np.where(n>3)[0]
    Y,X=np.mgrid[0:h,0:w];q=rr(p,X,Y)/2-.5;bg=np.stack([np.interp(q,k,nd.gaussian_filter1d(np.bincount(b,v[:,c])[k]/n[k],1.2)) for c in range(3)],2)
    f=nd.gaussian_filter(hole.astype(float),3)[...,None]*0+nd.distance_transform_edt(hole).clip(0,8)[...,None]/8
    out=l.copy();out[...,:3]=l[...,:3]*(1-f)+bg*f
    # edges of the hole are plain wall, so the blend has nothing of the old piece in it
    s=basew/(bb[2]-bb[0]);sz=round(440*s);im=Image.fromarray(out.round().clip(0,255).astype('uint8'))
    im.alpha_composite(P.resize((sz,sz),Image.LANCZOS),(round(cx-(bb[0]+bb[2])/2*s),round(foot-bb[3]*s)));o=np.asarray(im).copy();keep=bars|~zone;o[keep]=l[keep].astype('uint8')
    Image.fromarray(o).save(A+name+'.png')
cell('assets/quests/the-escape.webp',(94,240,379,493),[(109,122),(158,171),(207,219),(255,267),(303,315),(351,363)],[(261,274),(437,450)],(158,232,318,493),238,477,200,'the-escape')
cell('quests/frame/img/big-cells.webp',(48,320,329,656),[(81,98),(131,148),(181,198),(231,248),(281,298)],[(310,326),(597,615)],(96,362,276,656),189.5,642,232,'big-cells')
from PIL import Image
c=Image.new('RGB',(1500,980));
for i,(n,p,b) in enumerate((('the-escape','assets/quests/',(90,200,385,500)),('big-cells','quests/frame/img/',(20,300,360,664)))):
    for j,f in enumerate((R+p+n+'.webp',A+n+'.png')):
        q=Image.open(f).convert('RGB').crop(b);q=q.resize((700,round(700*q.height/q.width)));q=q.resize((q.width*2//3,q.height*2//3));c.paste(q,(j*480+0,i*490))
c.crop((0,0,960,980)).save(A+'v.png')
