# sizetest.py folder : numbers for one set at 39 px. contrast = how far each piece stands off each square, sides = how far white stands off black
import sys,glob,os,numpy as np
from PIL import Image
from truesize import R,IDS
TH=sorted({os.path.basename(f).rsplit('_',1)[0] for f in glob.glob(R+'board-squares/*.png')})
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def Y(a): return (lin(a[...,:3])@[.2126,.7152,.0722])
def load(f,px=39): i=Image.open(f).convert('RGBA'); w=2 if i.width>i.height*1.5 else 1; return np.asarray(i.resize((round(px*.94*w),round(px*.94)),Image.LANCZOS)).astype(float)/255
def rate(d,get,ids=IDS):
    bg={(t,s):Y(np.asarray(Image.open(f'{R}board-squares/{t}_{s}.png').convert('RGB').resize((1,1),Image.BOX)).astype(float)/255)[0,0] for t in TH for s in('light','dark')}
    bad=[]; bodyL={}
    for p in ids:
        for c in('white','black'):
            a=load(get(d,p,c)); al=a[...,3]; y=Y(a); bodyL[p,c]=(y*al).sum()/al.sum()
            for k,b in bg.items():
                m=al*y+(1-al)*b; cr=np.maximum((m+.05)/(b+.05),(b+.05)/(m+.05)); vis=(cr>1.8).sum()/max(1,(al>.5).sum())   # share of the shape that clearly differs from its square
                if vis<.45: bad.append((round(vis,2),p,c,*k))
        if p!='Y' and (bodyL[p,'white']+.05)/(bodyL[p,'black']+.05)<2.6: bad.append((round((bodyL[p,'white']+.05)/(bodyL[p,'black']+.05),2),p,'sides close'))
    masks={p:np.asarray(Image.fromarray((load(get(d,p,'white'))[...,3]*255).astype('uint8')).resize((37,37))).astype(float)/255 for p in ids}; near=[]
    for i,p in enumerate(ids):
        for q in ids[i+1:]:
            u=np.maximum(masks[p],masks[q]).sum(); n=np.minimum(masks[p],masks[q]).sum()/u
            if n>.80: near.append((round(n,2),p,q))
    cov={p:round(float((masks[p]>.5).mean()),2) for p in ids}
    return sorted(bad,key=lambda t:t[0]),sorted(near,reverse=True),cov
g1=lambda d,p,c:(glob.glob(f'{d}/pieces/{p}_*_{c}.png') or glob.glob(f'{d}/pieces/{p}_*.png'))[0]
g2=lambda d,p,c:f'{d}/{p}_{c}.png'
if __name__=='__main__':
    for d in sys.argv[1:]:
        b,n,c=rate(d,g1 if os.path.isdir(d+'/pieces') else g2); print(os.path.basename(d),'weak:',len(b),b[:14],'\n  shapes alike:',n[:10],'\n  thin:',{k:v for k,v in c.items() if v<.30})
