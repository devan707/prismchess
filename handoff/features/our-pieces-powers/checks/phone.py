from PIL import Image, ImageDraw, ImageFont
import math
S=2; W,H=920,900
im=Image.new("RGB",(W*S,H*S),"#0b0c12"); d=ImageDraw.Draw(im)
def F(n,b="Regular"): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{b}.otf",int(n*S))
try: C=lambda n: ImageFont.truetype("/mnt/project-files/prism-chess-1.3/piece-maker/page/fonts/cinzel-latin-700-normal.woff2",int(n*S)); C(10)
except Exception as e: print("cinzel",e); C=lambda n:F(n,"Bold")
INK="#f4f1ea"; MUTE="#a5a9b4"; GOLD="#f2c14e"; CARD="#12181c"; LINE="#343b45"; DK="#565a7d"; LT="#ebe8dd"
def T(x,y,t,f,c=INK,a="la"): d.text((x*S,y*S),t,font=f,fill=c,anchor=a)
def box(x,y,w,h,r=5,fill=None,o=LINE,k=1): d.rounded_rectangle([x*S,y*S,(x+w)*S,(y+h)*S],radius=r*S,fill=fill,outline=o,width=int(k*S))
def edge(x,y,w,h):
    n=w+h
    lay=Image.new("RGB",im.size); L=ImageDraw.Draw(lay)
    for i in range(int(n*S)):
        t=i/(n*S); a,b,c=(247,176,160),(245,224,160),(196,176,245)
        p=(a,b,t*2) if t<.5 else (b,c,t*2-1); col=tuple(int(p[0][k]+(p[1][k]-p[0][k])*p[2]) for k in range(3))
        L.line([(x*S+i,y*S),(x*S+i-h*S,(y+h)*S)],fill=col,width=3)
    m=Image.new("L",im.size,0); ImageDraw.Draw(m).rounded_rectangle([x*S,y*S,(x+w)*S,(y+h)*S],radius=5*S,outline=255,width=2*S); im.paste(lay,(0,0),m)
def rot(cx,cy,a): 
    a=math.radians(a); return lambda px,py:((cx+px*math.cos(a)-py*math.sin(a))*S,(cy+px*math.sin(a)+py*math.cos(a))*S)
def arc(cx,cy,face,q): d.arc([(cx-q)*S,(cy-q)*S,(cx+q)*S,(cy+q)*S],face-135,face-45,fill=GOLD,width=4*S)
def tank(cx,cy,face):
    R=rot(cx,cy,face); d.polygon([R(-14,-12),R(-9,-12),R(-9,14),R(-14,14)],fill="#2d3140"); d.polygon([R(9,-12),R(14,-12),R(14,14),R(9,14)],fill="#2d3140")
    d.polygon([R(-9,-9),R(9,-9),R(9,12),R(-9,12)],fill="#fbfaf5",outline="#2d3140"); d.polygon([R(-2.5,-20),R(2.5,-20),R(2.5,2),R(-2.5,2)],fill="#fbfaf5",outline="#2d3140")
def car(cx,cy,face,front,ghost=False):
    R=rot(cx,cy,face); o="#8d8fae" if ghost else "#2d3140"; f=None if ghost else ("#fbfaf5" if front else "#d9c9a0")
    pts=[R(-9,18),R(-9,-10),R(0,-18),R(9,-10),R(9,18)] if front else [R(-9,-18),R(9,-18),R(9,16),R(-9,16)]
    if ghost: d.line(pts+[pts[0]],fill="#fff6d8",width=2*S)
    else:
        d.polygon(pts,fill=f,outline=o); d.line(pts+[pts[0]],fill=o,width=2*S)
        if front: d.ellipse([v for p in (rot(cx,cy,face)(0,-4),) for v in (p[0]-4*S,p[1]-4*S,p[0]+4*S,p[1]+4*S)],fill="#2d3140")
Q=44
def board(x,y,rows=5,cols=5):
    for r in range(rows):
        for c in range(cols): d.rectangle([(x+c*Q)*S,(y+r*Q)*S,(x+(c+1)*Q)*S,(y+(r+1)*Q)*S],fill=LT if (r+c)%2 else DK)
    return lambda r,c:(x+(c+.5)*Q,y+(r+.5)*Q)
def dot(p): d.ellipse([(p[0]-5)*S,(p[1]-5)*S,(p[0]+5)*S,(p[1]+5)*S],fill="#e08a1e")
def chips(x,y,w,items,on):
    cx=x
    for t in items:
        f=F(14,"SemiBold" if t==on else "Medium"); tw=f.getlength(t)/S+22
        if cx+tw>x+w: cx=x; y+=44
        box(cx,y,tw,36,fill="#1a2026"); 
        if t==on: edge(cx,y,tw,36)
        T(cx+tw/2,y+18,t,f,INK if t==on else "#c9ccd4","mm"); cx+=tw+7
    return y+36
def rows(x,y,w,rs):
    y0=y; seps=[]
    for lab,val,ch in rs:
        T(x+12,y+23,lab,F(14.5),MUTE,"lm"); T(x+w-30,y+23,val,F(14.5,"SemiBold"),INK,"rm")
        u=-1 if ch else 1; a=x+w-19; d.line([((a-4)*S,(y+23-2*u)*S),(a*S,(y+23+2*u)*S),((a+4)*S,(y+23-2*u)*S)],fill=MUTE,width=int(1.5*S))
        y+=46
        if ch: y=chips(x+12,y,w-24,ch,val)+13
        seps.append(y)
    box(x,y0,w,y-y0)
    for s in seps[:-1]: d.line([x*S,s*S,(x+w)*S,s*S],fill=LINE,width=S)
    return y
def phone(x,title,sub,draw,rs,res):
    y=92; box(x,y,410,776,18,fill="#0f1418",o="#2a303a",k=2)
    T(x,30,title,F(24,"Bold")); T(x,62,sub,F(15.5),MUTE)
    P=board(x+16,y+18); draw(P)
    T(x+252,y+26,title,C(17)); 
    box(x+16,y+254,378,46,fill=CARD); T(x+30,y+277,"How it moves",F(15,"SemiBold"),INK,"lm"); T(x+380,y+277,res[0],F(14),MUTE,"rm")
    cy=y+314; hh=res[2]; box(x+16,cy,378,hh,fill=CARD,o=LINE); edge(x+16,cy,378,hh)
    T(x+30,cy+24,"Size and facing",C(16),INK,"lm"); e=rows(x+28,cy+44,354,rs)
    yy=e+14
    for l in res[1]: T(x+30,yy,l,F(14.5),MUTE); yy+=21
    b=cy+hh+14; box(x+16,b,378,46,fill="#0b0f12"); T(x+205,b+23,"+  Add an ability",F(15,"SemiBold"),INK,"mm")
def A(P):
    for r in range(0,2): dot(P(r,2))
    p=P(2,2); tank(*p,0); arc(*p,0,27)
    for f,q in((90,(2,3)),(270,(2,1))):
        z=P(*q); R=rot(*z,f); d.line([R(0,10),R(0,-8)],fill=GOLD,width=3*S); d.polygon([R(-6,-5),R(6,-5),R(0,-14)],fill=GOLD)
def B(P):
    a,b,c=P(1,1),P(2,1),P(1,2); car(*b,0,False,True); 
    car(*a,90,False); car(*c,90,True); arc(*c,90,27)
    R=rot(P(3,1)[0],P(3,1)[1],0); d.line([P(4,1)[0]*S,(P(4,1)[1]+8)*S,P(3,1)[0]*S,(P(3,1)[1]-4)*S],fill="#fff6d8",width=2*S); d.polygon([R(-5,-2),R(5,-2),R(0,-11)],fill="#fff6d8")
phone(30,"A slow tank","You turn it, a quarter at a time",A,[("Size","1 square",None),("Faces","You turn it",["Always ahead","The way it last moved","You turn it"]),("How far it turns","A quarter",None),("When it turns","Instead of moving",None)],("Up to 2, forward",["Now it can turn a quarter instead of moving.","Forward is the way it faces."],388))
phone(480,"A train","Two squares, and the back follows",B,[("Size","2 in a line",["1 square","2 side by side","2 in a line"]),("Faces","The way it last moved",None)],("Up to 3, straight",["Now it takes 2 squares. The back goes where","the front was, round corners too."],252))
out="/mnt/project-files/prism-chess-1.3/our-pieces-for-players/2-settings-on-a-phone.png"; im.save(out)
