# split a grid image into pieces by connected alpha areas. usage: split.py src outprefix [n]
import sys
import numpy as np
from PIL import Image, ImageFilter
src,pre=sys.argv[1:3]; 
im=Image.open(src).convert('RGBA'); a=np.asarray(im)[...,3]>60
s=4; h,w=a.shape; sm=np.asarray(Image.fromarray((a*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)).resize((w//s,h//s),Image.BOX))>40
lab=np.zeros(sm.shape,int); n=0
for y,x in zip(*np.nonzero(sm)):
    if lab[y,x]: continue
    n+=1; st=[(y,x)]; lab[y,x]=n
    while st:
        cy,cx=st.pop()
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                ny,nx=cy+dy,cx+dx
                if 0<=ny<sm.shape[0] and 0<=nx<sm.shape[1] and sm[ny,nx] and not lab[ny,nx]: lab[ny,nx]=n; st.append((ny,nx))
big=[]
for i in range(1,n+1):
    ys,xs=np.nonzero(lab==i)
    if len(ys)>sm.size*0.01: big.append((i,ys.mean(),xs.mean()))
# order by quadrant
big.sort(key=lambda t:(t[1]>sm.shape[0]/2,t[2]))
# small bits join nearest big
cent={i:(y,x) for i,y,x in big}
for i in range(1,n+1):
    if i in cent: continue
    ys,xs=np.nonzero(lab==i)
    j=min(cent,key=lambda k:(cent[k][0]-ys.mean())**2+(cent[k][1]-xs.mean())**2) if cent else None
    if j: lab[lab==i]=j
print(len(big))
L=np.asarray(Image.fromarray(lab.astype('int32')).resize((w,h),Image.NEAREST))
arr=np.asarray(im)
for k,(i,_,_) in enumerate(big):
    m=arr.copy(); m[...,3]=np.where(L==i,m[...,3],0); p=Image.fromarray(m); p.crop(p.getchannel('A').getbbox()).save(f'{pre}{k}.png')
