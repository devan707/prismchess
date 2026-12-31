from PIL import Image, ImageDraw, ImageFont
import math
S=2; W,H=900,1010
im=Image.new("RGB",(W*S,H*S),"#14121b"); d=ImageDraw.Draw(im)
F=lambda n,b=False: ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-%s.otf"%("Bold" if b else "Regular"),n*S)
GOLD="#f2c14e"; INK="#f4f1ea"; MUTE="#a9a3b8"; L="#d9d2c0"; D="#8a7f9c"; RED="#e4572e"
Q=74
def board(x,y,face,ghost=None,fire=False,n=3):
    for r in range(n):
        for c in range(n):
            d.rectangle([(x+c*Q)*S,(y+r*Q)*S,(x+(c+1)*Q)*S,(y+(r+1)*Q)*S],fill=L if (r+c)%2==0 else D)
    cx,cy=x+1.5*Q,y+1.5*Q
    # enemy pawn straight behind (below)
    ex,ey=x+1.5*Q,y+2.5*Q
    if fire: d.rounded_rectangle([(x+Q+3)*S,(y+2*Q+3)*S,(x+2*Q-3)*S,(y+3*Q-3)*S],radius=8*S,outline=RED,width=5*S)
    d.ellipse([(ex-12)*S,(ey-25)*S,(ex+12)*S,(ey-1)*S],fill="#1c1a24"); d.polygon([((ex-9)*S,(ey-4)*S),((ex+9)*S,(ey-4)*S),((ex+19)*S,(ey+24)*S),((ex-19)*S,(ey+24)*S)],fill="#1c1a24")
    a=math.radians(face)
    R=lambda px,py:((cx+px*math.cos(a)-py*math.sin(a))*S,(cy+px*math.sin(a)+py*math.cos(a))*S)
    # cannon from above, barrel to the top
    d.polygon([R(-24,-8),R(-14,-8),R(-14,22),R(-24,22)],fill="#5a3d25"); d.polygon([R(14,-8),R(24,-8),R(24,22),R(14,22)],fill="#5a3d25")
    d.polygon([R(-13,20),R(13,20),R(9,-32),R(-9,-32)],fill="#fbfaf5",outline="#3b3548",width=2*S)
    d.polygon([R(-12,-28),R(12,-28),R(12,-35),R(-12,-35)],fill="#fbfaf5",outline="#3b3548",width=2*S)
    b=[cx-46,cy-46,cx+46,cy+46]; d.arc([v*S for v in b],face-90-45,face-90+45,fill=GOLD,width=6*S)
def arrow(x,y,t):
    d.line([x*S,y*S,(x+44)*S,y*S],fill=GOLD,width=4*S); d.polygon([((x+44)*S,(y-9)*S),((x+58)*S,y*S),((x+44)*S,(y+9)*S)],fill=GOLD)
    d.text(((x+27)*S,(y-26)*S),t,font=F(15,True),fill=GOLD,anchor="mm")
def T(x,y,t,n,b=False,c=INK,a="la"): d.text((x*S,y*S),t,font=F(n,b),fill=c,anchor=a)
B=3*Q
T(40,34,"An enemy is right behind your cannon",30,True)
T(40,76,"The gold arc shows which way it faces.",20,c=MUTE)
y=130; T(40,y,"1. Any way in one move",25,True); y+=46
board(40,y,0); arrow(280,y+B/2,"1 move"); board(358,y,180,fire=True)
T(604,y+62,"It fires on your",20); T(604,y+88,"next turn.",20)
y=430; T(40,y,"2. A quarter turn at a time",25,True); y+=46
board(40,y,0); arrow(276,y+B/2,"1 move"); board(346,y,90); arrow(582,y+B/2,"1 move"); board(652,y,180,fire=True)
T(40,y+B+20,"Two moves to get round, so coming up behind it pays off.",20)
T(40,790,"The same for both",22,True)
T(40,826,"Turning is your whole move. It never takes anything.",20,c=MUTE); T(40,856,"The piece can still move without turning.",20,c=MUTE)
im=im.crop((0,0,W*S,910*S)); import os; out="/mnt/project-files/prism-chess-1.3/our-pieces-for-players"; os.makedirs(out,exist_ok=True); im.save(out+"/1-how-far-it-turns.png")
