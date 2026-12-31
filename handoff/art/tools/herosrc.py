# herosrc.py : takes the crystal off the drawn staff and makes the staff taller; the frosted prism is drawn on top in the scene
import sys,numpy as np
from PIL import Image,ImageDraw
R='/mnt/project-files/ludo-prism-chess/raw/'; UP=150; K=4
q=Image.open(R+(sys.argv[3] if len(sys.argv)>3 else 'hero_wizard_b.webp')).convert('RGBA'); w,h=q.size; o=Image.new('RGBA',(w,h+UP),(0,0,0,0)); o.paste(q,(0,UP)); a=np.asarray(o).copy(); yy,xx=np.mgrid[0:h+UP,0:w]
m=(yy<UP+206)&(xx<286)&(yy<UP+206-(np.clip(xx-262,0,99))*.55); a[m,3]=0; o=Image.fromarray(a)
X=lambda y:264+(y-645)*.0506
l=Image.new('RGBA',(w*K,(h+UP)*K),(0,0,0,0)); d=ImageDraw.Draw(l); G=(0,60,42,255); GO=(201,160,72,255); IV=(255,246,226,255)
def bar(y0,y1,r,c,dx=0): d.polygon([((X(y0)-r+dx)*K,(y0+UP)*K),((X(y0)+r+dx)*K,(y0+UP)*K),((X(y1)+r+dx)*K,(y1+UP)*K),((X(y1)-r+dx)*K,(y1+UP)*K)],fill=c)
TOP=int(sys.argv[1]) if len(sys.argv)>1 else -104; OUT=sys.argv[2] if len(sys.argv)>2 else 'hero_wizard.png'
bar(TOP-3,372,16.5,G); bar(TOP+4,372,9,GO); bar(TOP+4,372,2.2,IV,-4.5)
for y,r,t in((TOP+2,21,15),(TOP+34,16,9),(196,18,11))[:3 if TOP<100 else 1]: bar(y-t/2-6,y+t/2+6,r+6.5,G); bar(y-t/2,y+t/2,r,GO); bar(y-t/2,y+t/2,3,IV,-r*.45)
l=l.resize((w,h+UP),Image.LANCZOS)
# keep the hand in front of the staff
b=np.asarray(l).copy(); hand=(yy>UP+366); b[hand,3]=0; o.alpha_composite(Image.fromarray(b)); o.save(R+OUT); bb=o.getchannel('A').point(lambda v:255*(v>76)).getbbox(); print(bb,'tip',((X(TOP)-bb[0])/(bb[2]-bb[0]),(TOP+UP-bb[1])/(bb[3]-bb[1])),'foot',(( (180+540)/2-bb[0])/(bb[2]-bb[0])))
