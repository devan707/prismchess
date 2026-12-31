from PIL import Image, ImageFilter, ImageDraw, ImageChops
import numpy as np
from scipy import ndimage as nd
a=Image.open('src/assets/logo.webp').convert('RGBA'); A=np.array(a).astype(float)
al=A[...,3]>128; lum=A[...,:3]@[.299,.587,.114]
sil=nd.binary_fill_holes(al)
dark=al&(lum<80)
lab,n=nd.label(dark)
# the outline is the biggest dark part; what's inside stays as holes
sizes=nd.sum(dark,lab,range(1,n+1)); 
core=nd.binary_erosion(sil,iterations=9)
ink=dark&core
lab,n=nd.label(ink); 
for i in range(1,n+1):
    ys,xs=np.where(lab==i)
    if len(ys)>60: print(i,len(ys),xs.min(),xs.max(),ys.min(),ys.max())
def out(holes,name):
    m=Image.fromarray(((sil&~holes)*255).astype('uint8'))
    m=m.crop(m.getbbox()); s=max(m.size); q=Image.new('L',(s,s)); q.paste(m,((s-m.width)//2,(s-m.height)//2))
    k=88; q=q.resize((k,k),Image.LANCZOS); b=Image.new('L',(96,96)); b.paste(q,(4,4))
    im=Image.new('RGBA',(96,96),(255,255,255,0)); im.putalpha(b); im.save(name,optimize=True)
upper=np.zeros_like(ink); upper[:290]=1
eye=np.zeros_like(ink); eye[140:225,175:290]=1
th=lambda m,i: nd.binary_dilation(m,iterations=i)
y,x=np.mgrid[:512,:512]
lines=np.zeros_like(ink)
for yy in (363,448): lines|=(abs(y-yy)<=7)
eyefill=nd.binary_fill_holes(th(ink&eye,2))
mouth=np.zeros_like(ink); mouth[232:292,85:260]=1
out(eyefill|lines,'/tmp/b1.png')
out(eyefill|th(ink&mouth.astype(bool),4)|lines,'/tmp/b2.png')
out(th(ink,3),'/tmp/b3.png')
c=Image.new('RGBA',(1000,330),(30,32,36,255))
for i in range(3):
    b=Image.open(f'/tmp/b{i+1}.png'); X=i*330
    c.alpha_composite(b.resize((240,240)),(X+5,5))
    for j,s in enumerate((24,36,48,72)): c.alpha_composite(b.resize((s,s),Image.LANCZOS),(X+10+j*62,250))
c.save('/tmp/b.png')
