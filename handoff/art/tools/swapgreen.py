# swapgreen.py src out r,g,b [outline r,g,b] : change dark green lines to another colour, add an outline
import sys,numpy as np
from PIL import Image,ImageFilter
i=Image.open(sys.argv[1]).convert('RGBA');a=np.asarray(i).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
w=np.clip((np.minimum(g-r,40)-8)/20,0,1)*np.clip((150-r)/60,0,1)*(g>=b*0.8)
c=np.array([float(x) for x in sys.argv[3].split(',')]);a[...,:3]=a[...,:3]*(1-w[...,None])+c*w[...,None]
a[...,3]=np.where(a[...,3]<40,0,a[...,3]);i=Image.fromarray(a.astype('uint8'))
if len(sys.argv)>4:
    k=24;p=Image.new('RGBA',(i.width+2*k,i.height+2*k),(0,0,0,0));p.paste(i,(k,k));m=p.getchannel('A').filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(1))
    o=Image.new('RGBA',p.size,tuple(int(x) for x in sys.argv[4].split(','))+(255,));o.putalpha(m);o.alpha_composite(p);i=o
i.save(sys.argv[2])
