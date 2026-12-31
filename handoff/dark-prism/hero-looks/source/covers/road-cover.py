import numpy as np;from PIL import Image,ImageFilter;from scipy import ndimage as nd
A='/home/user/w/art/';R='/home/claude/devan707/prismchess/src/';H='/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/'
rd=lambda f,m='RGBA':np.asarray(Image.open(f).convert(m)).astype(float)
def swap(live,old,new):
    o,n,l=rd(A+old+'.png'),rd(A+new+'.png'),rd(live)
    ch=nd.binary_dilation(abs(o-n).max(2)>2,iterations=2);s=nd.gaussian_filter(ch.astype(float),.8)[...,None];s[~ch]=0
    return np.where(ch[...,None],n,l)
road=swap(R+'assets/quests/the-road.webp','r-old','r-new');Image.fromarray(road.round().astype('uint8')).convert('RGB').save(A+'the-road.png')
b=swap(R+'quests/frame/img/big-road.webp','b-old','b-new');Image.fromarray(b.round().astype('uint8')).save(A+'big-road.png')
o,l=rd(A+'b-old.png'),rd(R+'quests/frame/img/big-road.webp');print('big-road check',abs(o-l).max(2)[480:745,120:390].mean())
def cell(live,box,vb,hb,where,size,name):
    """box: inside of the cell; vb, hb: its bars (edges); where: middle and foot of the piece."""
    l=rd(live);h,w=l.shape[:2];x0,y0,x1,y1=box;bars=np.zeros((h,w),bool)
    for a,c in vb: bars[y0:y1,a:c]=True
    for a,c in hb: bars[a:c,x0:x1]=True
    old=Image.open(R+'quests/frame/img/big-war.webp').convert('RGBA')
    px,py,ps=where;m=np.zeros((h,w));q=old.resize((ps,ps));t=Image.new('L',(w,h));t.paste(q.getchannel('A'),(int(px-ps/2),py-ps));gone=nd.binary_dilation(np.asarray(t)>8,iterations=5)|bars
    zone=np.zeros((h,w),bool);zone[y0:y1,x0:x1]=True
    # what's behind him: filled in from the wall of the cell that shows
    bg=l.copy();hole=gone&zone;known=zone&~gone
    k=known.astype(float);
    for c in range(l.shape[2]):
        num=nd.gaussian_filter(l[...,c]*k,26);den=nd.gaussian_filter(k,26);bg[...,c][hole]=(num/np.maximum(den,1e-6))[hole]
    im=Image.fromarray(bg.round().clip(0,255).astype('uint8'));p=Image.open(H+'big-hero-grayhair.png').convert('RGBA').resize((size,size),Image.LANCZOS)
    im.alpha_composite(p,(int(px-size/2),py-size));r=np.asarray(im).astype(float).copy();r[bars&zone]=l[bars&zone];r[~zone]=l[~zone]
    Image.fromarray(r.round().astype('uint8')).save(A+name+'.png')
import sys
if len(sys.argv)>1:
    for n,f,b in (('e1','assets/quests/the-escape.webp',(90,90,385,500)),('e2','quests/frame/img/big-cells.webp',(20,180,360,664))):
        Image.open(R+f).convert('RGBA').crop(b).resize(((b[2]-b[0])*4,(b[3]-b[1])*4),Image.NEAREST).save(A+n+'.png')
    l=rd(R+'assets/quests/the-escape.webp','L');print('row 300 (escape)',[(x,int(l[230,x])) for x in range(90,385)][::1]);l=rd(R+'quests/frame/img/big-cells.webp','L');print('row',[(x,int(l[300,x])) for x in range(20,360)])
    e=rd(R+'assets/quests/the-escape.webp','L');print('col 120+',[(y,int(e[y,130])) for y in range(255,460)]);print('col cells',[(y,int(l[y,65])) for y in range(300,620)])
