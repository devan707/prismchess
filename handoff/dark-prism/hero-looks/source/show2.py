# Color and white side by side at phone size (3 pixels a point). The boards are earlier stills of the two levels, only his piece is changed. python3 -I show.py PIECES OUT.png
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
    t=Image.open(I+'light.webp').convert('RGB').resize((101,101));t=Image.blend(t,Image.new('RGB',t.size,(205,232,242)),.62);b.paste(t,(230,230));put(b,PIC[new][0],280,281,99);return b
def road(new):
    a=Image.open(P+'quests/the-road/built-bridge.png').convert('RGB')
    a.paste(a.crop((263,738,327,801)),(453,547));top=a.crop((327,738,390,801));a.paste(top.crop((0,40,63,63)),(453,524))
    z=2;b=a.crop((258,488,530,672)).resize((272*z,184*z),Image.LANCZOS);X,Y=(484.5-258)*z,(578.5-488)*z
    put(b,PIC[new][1],int(X),int(Y),116)
    q=Image.new('RGBA',(b.width*3,b.height*3));d=ImageDraw.Draw(q);r=37*z*3;c=(X*3,Y*3)
    for w,col,e in ((27,(20,16,8,255),3),(17,(255,201,86,255),0)): d.arc([c[0]-r-w/2,c[1]-r-w/2,c[0]+r+w/2,c[1]+r+w/2],-101-e,19+e,fill=col,width=w)
    q=q.resize(b.size,Image.LANCZOS);b.paste(q,(0,0),q);return b
PIC=[(I+'war.webp',I+'war-sword.webp'),(O+'hero.png',O+'hero-sword.png'),(O+'hero-white.png',O+'hero-white-sword.png')]
W=1170;o=Image.new('RGB',(W,1700),'#10131c');d=ImageDraw.Draw(o)
def words(x,y,t,s=26,c='#e8ecf4'): d.text((x,y),t,font=F(s),fill=c)
words(24,24,'In color',34,'#ffd27a');words(603,24,'In white',34,'#ffd27a')
for x,n in ((24,1),(603,2)):
    a=escape(n).crop((8,0,551,345));o.paste(a,(x,80));o.paste(road(n),(x,490));words(x,434,'The Escape, in his cell');words(x,868,'The Road, with sword and shield')
    o.paste('#33405a',(x,930,x+543,1230));w='' if n==1 else '-white'
    for k,f in enumerate((f'big-hero{w}.png',f'big-hero{w}-sword.png')):
        k_=op(O+f).resize((262,262),Image.LANCZOS);o.paste(k_,(x+6+k*270,950),k_)
words(24,1262,'Beside the other pieces',34,'#ffd27a')
for j,(l,k) in enumerate((('light','dark'),('night-light','night-dark'))):
    for c,x0 in ((1,24),(2,603)):
        R=[*PIC[c],I+'princess.webp',I+'wiz.webp',I+'ske.webp']
        for i,f in enumerate(R):
            x=x0+i*109;y=1320+j*120;t=op(I+(l if (i+j)%2==0 else k)+'.webp').resize((109,112)).convert('RGB');o.paste(t,(x,y));p=op(f).resize((98,98),Image.LANCZOS);o.paste(p,(x+5,y+8),p)
words(24,1600,'Nothing in the live game has changed.',24,'#9fb0c8')
o.crop((0,0,W,1650)).save(sys.argv[2])
