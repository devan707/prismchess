# Old and new side by side at phone size (3 pixels a point). The boards are earlier stills of the two levels, only his piece is changed. python3 -I show.py PIECES OUT.png
import sys,glob;from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops
O=sys.argv[1]+'/';I='/home/claude/devan707/prismchess/src/quests/frame/img/';P='/mnt/project-files/prism-chess-1.3/'
D=[f for f in glob.glob('/usr/share/fonts/**/DejaVuSans-Bold.ttf',recursive=True)];F=lambda s:ImageFont.truetype(D[0],s)
op=lambda f:Image.open(f).convert('RGBA')
def put(b,f,cx,cy,s,glow=True):
    k=op(f).resize((s,s),Image.LANCZOS);x,y=cx-s//2,cy-s//2
    if glow:
        for r,o in ((16,150),(6,170)):
            m=Image.new('L',b.size);m.paste(k.getchannel('A'),(x,y));m=m.filter(ImageFilter.GaussianBlur(r)).point(lambda v:v*o//255);b.paste((120,205,255),(0,0),m)
    m=Image.new('RGBA',b.size);m.paste(k,(x,y),k);sh=Image.new('L',b.size);sh.paste(k.getchannel('A'),(x,y+5));b.paste((0,0,0),(0,0),sh.filter(ImageFilter.GaussianBlur(4)).point(lambda v:v//2));b.paste(k,(x,y),k)
def escape(new):
    b=Image.open(P+'quests/the-escape/4-alone.png').convert('RGB').crop((338,1380,900,1740))
    t=Image.open(I+'light.webp').convert('RGB').resize((101,101));t=Image.blend(t,Image.new('RGB',t.size,(205,232,242)),.62);b.paste(t,(230,230));put(b,O+'hero.png' if new else I+'war.webp',280,281,99);return b
def road(new):
    a=Image.open(P+'quests/the-road/built-bridge.png').convert('RGB')
    a.paste(a.crop((263,738,327,801)),(453,547));top=a.crop((327,738,390,801));a.paste(top.crop((0,40,63,63)),(453,524))
    z=2;b=a.crop((258,488,530,672)).resize((272*z,184*z),Image.LANCZOS);X,Y=(484.5-258)*z,(578.5-488)*z
    put(b,O+'hero-sword.png' if new else I+'war-sword.webp',int(X),int(Y),116)
    q=Image.new('RGBA',(b.width*3,b.height*3));d=ImageDraw.Draw(q);r=37*z*3;c=(X*3,Y*3)
    for w,col,e in ((27,(20,16,8,255),3),(17,(255,201,86,255),0)): d.arc([c[0]-r-w/2,c[1]-r-w/2,c[0]+r+w/2,c[1]+r+w/2],-101-e,19+e,fill=col,width=w)
    q=q.resize(b.size,Image.LANCZOS);b.paste(q,(0,0),q);return b
W=1170;o=Image.new('RGB',(W,1880),'#10131c');d=ImageDraw.Draw(o)
def words(x,y,t,s=26,c='#e8ecf4'): d.text((x,y),t,font=F(s),fill=c)
words(24,24,'Today',34,'#ffd27a');words(603,24,'New',34,'#ffd27a')
for x,n in ((24,0),(603,1)):
    a=escape(n).crop((8,0,551,345));o.paste(a,(x,80));b=road(n);o.paste(b,(x,490))
words(24,434,'The Escape, in his cell');words(603,434,'The Escape, in his cell');words(24,868,'The Road, with sword and shield');words(603,868,'The Road, with sword and shield')
words(24,950,'The new piece, large',34,'#ffd27a');words(792,950,'The paintings',34,'#ffd27a')
o.paste('#33405a',(24,1010,768,1400))
for x,f in ((32,'big-hero.png'),(400,'big-hero-sword.png')):
    k=op(O+f).resize((360,360),Image.LANCZOS);o.paste(k,(x,1025),k)
a=Image.open(P+'dark-prism/characters/full-size/warrior-sword.png').convert('RGB').crop((40,0,1040,1105)).resize((353,390),Image.LANCZOS);o.paste(a,(793,1010))
words(24,1412,'Before he has his sword');words(400,1412,'With his sword')
words(24,1490,'Beside the other pieces, light and dark squares',34,'#ffd27a')
R=[O+'hero.png',O+'hero-sword.png',I+'princess.webp',I+'wiz.webp',I+'ske.webp',I+'hound.webp']
for j,(l,k) in enumerate((('light','dark'),('night-light','night-dark'))):
    for i,f in enumerate(R+R):
        n=j*0+i;x=24+(i%12)*93;y=1555+j*125;t=op(I+(l if (i+i//6+j)%2==0 else k)+'.webp').resize((93,112)).convert('RGB').resize((93,112));o.paste(t,(x,y));p=op(f).resize((90,90),Image.LANCZOS);o.paste(p,(x+1,y+14),p)
words(24,1812,'His piece only. Nothing in the live game has changed.',24,'#9fb0c8')
o.save(sys.argv[2]);print(o.size)
