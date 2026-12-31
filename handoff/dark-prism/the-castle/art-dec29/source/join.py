# two zoomed halves of a painting on the screen -> one picture without the edge. python3 join.py top bottom out
import sys
from PIL import Image
import numpy as np
a,b=[Image.open(f).convert('RGB') for f in sys.argv[1:3]]; b=b.resize((a.width,round(b.height*a.width/b.width)))
o=Image.new('RGB',(a.width,1440)); o.paste(a.resize((a.width,720)),(0,0)); o.paste(b.resize((a.width,720)),(0,720))
x0,y0,x1,y1=[int(v) for v in sys.argv[4:8]] if len(sys.argv)>4 else (13,12,1142,1426)
o=o.crop((x0,y0,x1,y1)); print(o.size); o.save(sys.argv[3])
