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
PIC=[0,(O+'hero-white.png',O+'hero-white-sword.png'),(O+'hero-grayhair.png',O+'hero-grayhair-sword.png'),(O+'hero.png',O+'hero-sword.png')]
o=Image.new('RGB',(1170,1290),'#10131c');d=ImageDraw.Draw(o)
def words(x,y,t,s=26,c='#e8ecf4'): d.text((x,y),t,font=F(s),fill=c)
for c,w,t in ((1,'-white','1. All white'),(2,'-grayhair','2. White, dark hair'),(3,'','3. In color')):
    x=24+(c-1)*380;words(x,24,t,30,'#ffd27a');o.paste(escape(c).crop((104,100,462,345)),(x,80));o.paste(road(c).crop((186,0,544,368)),(x,345))
    o.paste('#33405a',(x,733,x+358,1000));k=op(O+f'big-hero{w}-sword.png').resize((250,250),Image.LANCZOS);o.paste(k,(x+54,741),k)
    for i,f in enumerate([PIC[c][1],I+'princess.webp',I+'wiz.webp']):
        q=op(I+('light' if i%2 else 'dark')+'.webp').resize((119,119)).convert('RGB');o.paste(q,(x+i*119,1020));p=op(f).resize((105,105),Image.LANCZOS);o.paste(p,(x+i*119+7,1027),p)
        q=op(I+('night-dark' if i%2 else 'night-light')+'.webp').resize((119,119)).convert('RGB');o.paste(q,(x+i*119,1145));o.paste(p,(x+i*119+7,1152),p)
o.save(sys.argv[2])
