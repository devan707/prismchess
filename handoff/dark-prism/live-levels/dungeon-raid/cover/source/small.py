import sys
from PIL import Image,ImageDraw
import numpy as np
a=Image.open(sys.argv[1]).convert('RGB'); W=760; m=Image.new('RGB',(W,560),(16,22,24)); y=8
def crop(im,r):
    w,h=im.size; 
    if w/h>r: q=int(h*r); return im.crop(((w-q)//2,0,(w+q)//2,h))
    q=int(w/r); return im.crop((0,(h-q)//2,w,(h+q)//2))
def shade(im,lines):
    c=np.asarray(im).astype(float); h,w=c.shape[:2]; cq=w/100; fs=min(13 if lines<2 else 15,90/(6*.72) if lines>1 else 90/(12*.72)); H=(17+fs*1.08*lines)*cq; o=np.zeros(h)
    for i in range(h):
        d=h-i
        if d<H: full=H-13*cq; o[i]=.88+(.62-.88)*d/full if d<full else .62*(H-d)/(13*cq)
    return Image.fromarray((c*(1-o[:,None,None])).astype('uint8'))
x=8
for w,r,l in((360,2,1),(180,2,1),(180,1.5,2)): t=crop(a,r).resize((w,int(w/r)),Image.LANCZOS); m.paste(t,(x,8)); m.paste(shade(t,l),(x,200)); x+=w+8
x=8
for w,r,l in((180,4/3,2),(150,1,2)): t=crop(a,r).resize((w,int(w/r)),Image.LANCZOS); m.paste(t,(x,395)); m.paste(shade(t,l),(x+190,395)); x+=390
m.save('small.png')
