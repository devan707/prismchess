import sys,os
from PIL import Image
d=sys.argv[1]; out=sys.argv[2]; ids=sys.argv[3:]
L=(236,231,218);D=(82,84,112)
def strip(sz):
    im=Image.new('RGB',(sz*len(ids),sz*4))
    for r,(col,bg0) in enumerate([('white',0),('white',1),('black',0),('black',1)]):
        for i,p in enumerate(ids):
            c=Image.new('RGBA',(sz,sz),(L if (bg0)==0 else D)+(255,))
            f=f'{d}/{p}_{col}.png'
            if os.path.exists(f):
                q=Image.open(f); k=int(sz*0.92); q.thumbnail((k,k),Image.LANCZOS); c.alpha_composite(q,((sz-q.width)//2,(sz-q.height)//2))
            im.paste(c.convert('RGB'),(i*sz,r*sz))
    return im
a=strip(120);b=strip(43)
W=max(a.width,b.width);o=Image.new('RGB',(W,a.height+b.height+10),'white');o.paste(a,(0,0));o.paste(b,(0,a.height+10));o.save(out)
