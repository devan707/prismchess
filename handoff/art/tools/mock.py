# mock.py theme out size rows...   row tokens like wR bN .. ; draws board
import sys,os
from PIL import Image
th,out,sq=sys.argv[1],sys.argv[2],int(sys.argv[3]); rows=[r.split(',') for r in sys.argv[4:]]
pd='.' ; W=len(rows[0])
sc=2; s=sq*sc
im=Image.new('RGBA',(W*s,len(rows)*s))
t={k:Image.open(f'tiles/{th}_{k}.png').resize((s,s),Image.LANCZOS) for k in('light','dark')}
for y,r in enumerate(rows):
    for x,_ in enumerate(r): im.paste(t['light' if (x+y)%2==0 else 'dark'],(x*s,y*s))
for y,r in enumerate(rows):
    for x,p in enumerate(r):
        if p in('','..'): continue
        c={'w':'white','b':'black'}[p[0]]; f=f'{p[1:]}_{c}.png'
        if not os.path.exists(f): continue
        q=Image.open(f)
        if p[1:]=='J': q=q.resize((int(s*1.94),int(s*.97)),Image.LANCZOS)
        else: q=q.resize((int(s*.94),)*2,Image.LANCZOS)
        im.alpha_composite(q,(x*s+(s*2-q.width if p[1:]=='J' else s-q.width)//2,y*s+(s-q.height)//2))
im.convert('RGB').save(out)
