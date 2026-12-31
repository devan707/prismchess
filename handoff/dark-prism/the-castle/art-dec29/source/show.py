# the pictures shown to Devan: covers.png, prizes.png, and a private look at the paintings beside the old doors
from PIL import Image,ImageDraw,ImageFont
import sys
D='/root/work/draw/castle/';Q=sys.argv[1];B='/root/work/musicbr/src/assets/badges/'
f=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
N=[('the-locked-hall','The Locked Hall','lock'),('the-courtyard','The Courtyard','whistle'),('the-doorkeepers','The Doorkeepers','halberd')]
o=Image.new('RGB',(1040,3*620+20),'#17142a');d=ImageDraw.Draw(o)
for i,(k,t,_) in enumerate(N): d.text((20,20+620*i),t,fill='#fff',font=f(40));o.paste(Image.open(D+f'cover-{k}.png').convert('RGB'),(20,80+620*i))
o.save(Q+'covers.png')
o=Image.new('RGB',(1040,3*350+70),'#23212e');d=ImageDraw.Draw(o)
for j,m in enumerate(('Bronze','Silver','Gold')): d.text((187+333*j,34),m,fill='#cfcbe0',font=f(30),anchor='mm')
for i,(_,t,p) in enumerate(N):
    for j,m in enumerate(('bronze','silver','gold')): q=Image.open(D+f'{m}-{p}.png').convert('RGBA').resize((330,330));o.paste(q,(22+333*j,65+350*i),q)
o.save(Q+'prizes.png')
