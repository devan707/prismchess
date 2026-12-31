from PIL import Image,ImageDraw,ImageFont
A='/home/user/w/art/';H='/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/';R='/home/claude/devan707/prismchess/src/';F=R+'quests/frame/img/'
Image.open(A+'who-sword.png').save(H+'face/who-warrior-torn.webp',quality=82,method=6)
for n in ('the-escape','the-road'): Image.open(A+n+'.png').convert('RGB').save(H+f'covers/{n}.webp',quality=90,method=6)
for n in ('big-cells','big-road'): Image.open(A+n+'.png').save(H+f'covers/{n}.webp',quality=90,method=6)
import glob
ft=lambda s,b=1: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',s)
W=1240;bg=(24,26,44);c=Image.new('RGB',(W,3040),bg);d=ImageDraw.Draw(c)
o=lambda p:Image.open(p).convert('RGBA')
def lab(x,y,t,s=30,col='#fff',b=1): d.text((x,y),t,font=ft(s,b),fill=col)
def put(i,x,y): c.paste(i,(int(x),int(y)),i)
y=24;lab(150,y,'Today');lab(780,y,'New');y+=60
def head(t):
    global y;lab(30,y,t,28,'#ffd77a');y+=48
head('His small face, for The Escape and The Road')
for k,p in enumerate((F+'who-warrior.webp',H+'face/who-warrior-torn.webp')): put(o(p).resize((315,360),Image.LANCZOS),130+k*630,y)
y+=390
for t,n in (('The Escape, cover','the-escape'),('The Road, cover','the-road')):
    head(t)
    for k,p in enumerate((R+f'assets/quests/{n}.webp',H+f'covers/{n}.webp')): put(o(p).resize((580,305),Image.LANCZOS),30+k*600,y)
    y+=335
head('Title pictures')
for n in ('big-cells','big-road'):
    for k,p in enumerate((F+n+'.webp',H+f'covers/{n}.webp')): put(o(p).resize((470,470),Image.LANCZOS),85+k*600,y)
    y+=490
head('The sword of light, for The Castle')
for k,p in enumerate((F+'big-war-sword.webp',H+'pieces/big-war-sword-of-light.png')):
    x=30+k*600;sm=p.replace('big-','')
    t=o(F+'night-dark.webp').resize((360,360));t.alpha_composite(o(p).resize((330,330),Image.LANCZOS),(15,15));put(t,x,y)
    for j,n in enumerate(('dark','light')):
        t=o(F+f'night-{n}.webp').resize((172,172));t.alpha_composite(o(sm).resize((156,156),Image.LANCZOS),(8,8));put(t,x+376,y+j*188)
y+=390
c=c.crop((0,0,W,y));c.save(H+'face-covers-sword-old-and-new.png');print(c.size)
c.resize((W*3//4,y*3//4)).save(A+'v.png')
