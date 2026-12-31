# The realm's card (4:3), with the prism high enough that the name below never covers it.  python3 card.py parts out.webp
import sys
from PIL import Image, ImageFilter
import math
P,OUT=sys.argv[1:3]; W,H=640,480
def lerp(stops,t):
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        if t<=b: k=(t-a)/(b-a); return tuple(x+(y-x)*k for x,y in zip(ca,cb))
    return stops[-1][1]
land=Image.open(f"{P}/land.png").convert("RGBA").resize((940,round(940*1659/1240)),Image.LANCZOS)
im=Image.new("RGBA",(W,H),"#0c1113"); im.alpha_composite(land.crop((150,420,150+W,420+H)))
sky=Image.new("RGBA",(1,330))
for y in range(330): sky.putpixel((0,y),tuple(round(v) for v in lerp([(0,(18,22,38,255)),(.45,(31,38,64,230)),(1,(31,38,64,0))],y/329)))
im.alpha_composite(sky.resize((W,330)))
S=1.62; CX,CY=320,158                                   # prism: 150 x 200 at scale 1, middle at CX,CY
aura=Image.new("RGBA",(W,H)); px=aura.load()
for y in range(H):
    for x in range(W):
        d=math.hypot((x-CX)/(215*S),(y-CY)/(155*S))
        if d<1: px[x,y]=tuple(round(v) for v in lerp([(0,(217,204,255,153)),(.5,(158,203,240,56)),(1,(158,203,240,0))],d))
im.alpha_composite(aura)
w,h=round(150*S),round(200*S); at=(round(CX-w/2),round(CY-h/2))
im.alpha_composite(Image.open(f"{P}/pd.png").convert("RGBA").resize((w,h),Image.LANCZOS),at if at[1]>=0 else (at[0],0),(0,max(0,-at[1])))
lit=Image.open(f"{P}/pl.png").convert("RGBA").resize((w,h),Image.LANCZOS)
m=Image.new("L",(1,h)); 
for y in range(h):
    v=(y/S-(108-46+0)) ; m.putpixel((0,y),round(255*min(1,max(0,(y/S-62)/30))))
a=lit.getchannel("A"); from PIL import ImageChops
lit.putalpha(ImageChops.multiply(a,m.resize((w,h))))
im.alpha_composite(lit,at if at[1]>=0 else (at[0],0),(0,max(0,-at[1])))
im.convert("RGB").resize((480,360),Image.LANCZOS).save(OUT,quality=88,method=6)
