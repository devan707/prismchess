# make white + black versions from an ivory/green/gold source; usage: recolor.py id src outdir [square]
import sys
import numpy as np
from PIL import Image, ImageFilter
pid,src,out=sys.argv[1:4]
im=Image.open(src).convert('RGBA'); a=np.asarray(im).astype(float)

def clean(al):
    h,w=al.shape; q=4; H,Wd=(h+q-1)//q,(w+q-1)//q
    sm=np.zeros((H,Wd),bool); ys,xs=np.nonzero(al>40); sm[ys//q,xs//q]=True
    lab=np.zeros((H,Wd),int); n=0; size={}
    for y,x in zip(*np.nonzero(sm)):
        if lab[y,x]: continue
        n+=1; st=[(y,x)]; lab[y,x]=n; k=0
        while st:
            cy,cx=st.pop(); k+=1
            for dy in(-1,0,1):
                for dx in(-1,0,1):
                    ny,nx=cy+dy,cx+dx
                    if 0<=ny<H and 0<=nx<Wd and sm[ny,nx] and not lab[ny,nx]: lab[ny,nx]=n; st.append((ny,nx))
        size[n]=k
    big=max(size.values()); keep=np.isin(lab,[i for i,k in size.items() if k>big*0.02])
    return np.where(np.kron(keep,np.ones((q,q),bool))[:h,:w],al,0)
a=a.copy(); a[...,3]=clean(a[...,3])
A=a[...,3]/255; rgb=a[...,:3]
# colour anchors
IV=np.array([255,246,226.]);GR=np.array([0,60,42.]);GO=np.array([201,160,72.])
P=np.stack([IV,GR,GO],1)
# solve soft weights: rgb ~ w1*IV+w2*GR+w3*GO, sum 1
M=np.vstack([P,np.ones((1,3))*255]); Mi=np.linalg.pinv(M)
v=np.concatenate([rgb,np.full(rgb.shape[:2]+(1,),255.)],2)
w=np.clip(v@Mi.T,0,1); w/=w.sum(2,keepdims=True)+1e-6
def paint(c): return np.clip(w@np.stack(c),0,255)
W=paint([(255,247,230),(4,48,36),(214,164,56)])
B=paint([(17,24,26),(233,200,122),(24,128,88)])
def finish(rgb,edge,edge2):
    h,wd=A.shape
    pad=40
    c=np.zeros((h+2*pad,wd+2*pad,4),np.uint8); c[pad:-pad,pad:-pad,:3]=rgb; c[pad:-pad,pad:-pad,3]=(A*255)
    c[...,3]=np.where(c[...,3]<16,0,c[...,3])
    art=Image.fromarray(c); al=art.getchannel('A'); bb=al.point(lambda x:255 if x>40 else 0).getbbox()
    S=max(bb[2]-bb[0],bb[3]-bb[1])
    def grow(k):
        r=max(3,int(S*k)|1); m=al
        while r>1:
            s=min(r,15); s=s if s%2 else s-1; m=m.filter(ImageFilter.MaxFilter(s)); r-=s-1
        return m.filter(ImageFilter.GaussianBlur(1))
    base=Image.new('RGBA',art.size,(0,0,0,0))
    for col,k in edge2:
        l=Image.new('RGBA',art.size,col+(255,)); l.putalpha(grow(k)); base.alpha_composite(l)
    base.alpha_composite(art); return base
WI=finish(W,None,[((4,48,36),0.022)])
BI=finish(B,None,[((10,16,18),0.03)])
for n,i in (('white',WI),('black',BI)):
    b=i.getchannel('A').getbbox(); i=i.crop(b)
    if pid=='J': W0,H0=1024,512
    else: W0=H0=512
    hf={'Q':.98,'B':.92,'N':.92,'R':.80,'P':.76,'X':.96}.get(pid,1)
    k=min((W0-24)/i.width,(H0-24)*hf/i.height); i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
    c=Image.new('RGBA',(W0,H0),(0,0,0,0))
    y=(H0-i.height)//2 if pid in 'JYH' else H0-12-i.height
    c.alpha_composite(i,((W0-i.width)//2,y)); c.save(f'{out}/{pid}_{n}.png')
