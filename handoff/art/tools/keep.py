# keep.py src out size [outline] : tidy a colour sprite without recolouring (prism, effects, icons)
import sys
import numpy as np
from PIL import Image,ImageFilter
s,o,S=sys.argv[1],sys.argv[2],int(sys.argv[3]); base=len(sys.argv)>4 and sys.argv[4]=='bottom'
i=Image.open(s).convert('RGBA'); a=np.asarray(i).copy(); a[...,3]=np.where(a[...,3]<16,0,a[...,3]); i=Image.fromarray(a)
b=i.getchannel('A').point(lambda x:255 if x>40 else 0).getbbox(); i=i.crop(b); k=min((S-S//21)/i.width,(S-S//21)/i.height)
i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS); c=Image.new('RGBA',(S,S),(0,0,0,0))
c.alpha_composite(i,((S-i.width)//2,S-S//42-i.height if base else (S-i.height)//2)); c.save(o)
