import sys
from PIL import Image
fs=sys.argv[2:]
L=(232,228,217);D=(79,83,110)
rows=[]
W=len(fs)*180
im=Image.new('RGB',(W,180*2+60),'white')
for i,f in enumerate(fs):
    p=Image.open(f).convert('RGBA'); bb=p.getchannel('A').getbbox(); p=p.crop(bb)
    for r,(s) in enumerate([170]):
        for k,bg in enumerate([L,D]):
            q=p.copy(); q.thumbnail((s-14,s-14)); c=Image.new('RGBA',(180,180),bg+(255,)); c.alpha_composite(q,((180-q.width)//2,(180-q.height)//2)); im.paste(c.convert('RGB'),(i*180,k*180))
    for k,bg in enumerate([L,D]):
        q=p.copy(); q.thumbnail((38,38),Image.LANCZOS); c=Image.new('RGBA',(43,43),bg+(255,)); c.alpha_composite(q,((43-q.width)//2,(43-q.height)//2)); im.paste(c.convert('RGB'),(i*180+20+k*43,368))
im.save(sys.argv[1])
