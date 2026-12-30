# Puts the pictures side by side, so a few files hold them all, and compares the dark ones before and after.
import os,glob,base64,io
from PIL import Image,ImageChops,ImageDraw
OUT=os.environ["OUT"]; A="/tmp/u/pics/after/"; B="/tmp/u/pics/before/"
def save(im,n,q=72): f=io.BytesIO(); im.convert("RGB").save(f,"JPEG",quality=q); open(f"{OUT}/{n}.txt","w").write(base64.b64encode(f.getvalue()).decode()); print(n,im.size,len(f.getvalue())//1024,"KB")
def op(f,w=None,cap=2200,raw=False):
    i=Image.open(f).convert("RGB")
    if "-390" in f and not raw: i=i.resize((390,round(i.height*390/i.width)),Image.LANCZOS)
    if w and i.width!=w: i=i.resize((w,round(i.height*w/i.width)),Image.LANCZOS)
    return i.crop((0,0,i.width,min(cap,i.height)))
def sheet(files,n,w):
    ims=[op(f,w) for f in files]
    if not ims: return
    o=Image.new("RGB",((w+12)*len(ims),max(i.height for i in ims)+24),(120,120,130)); d=ImageDraw.Draw(o)
    for k,(f,i) in enumerate(zip(files,ims)): o.paste(i,(k*(w+12),24)); d.text((k*(w+12)+4,6),os.path.basename(f),fill=(255,255,255))
    save(o,n)
ph=sorted(glob.glob(A+"*-light-390.png"),key=lambda f:(os.path.basename(f).startswith("s-"),f))
for k in range(0,len(ph),6): sheet(ph[k:k+6],f"phone-{k//6}",390)
wd=sorted(glob.glob(A+"*-light-1280.png"))
for k in range(0,len(wd),3): sheet(wd[k:k+3],f"wide-{k//3}",700)
for f in sorted(glob.glob(A+"*-dark-*.png")):
    g=B+os.path.basename(f)
    if not os.path.exists(g): print("no before",f); continue
    x,y=op(f,cap=99999),op(g,cap=99999); s=x.size==y.size; h=min(x.height,y.height); d=ImageChops.difference(x.crop((0,0,x.width,h)),y.crop((0,0,x.width,h))).convert("L").point(lambda v:255*(v>12)); box=d.getbbox(); print("dark",os.path.basename(f),"same size" if s else (x.size,y.size),"same" if not box else ("differs",box,round(100*d.histogram()[255]/(d.width*d.height),2),"%"))
for n in("home","home-in","play","community","games","create","christmas","start","s-playing","points","profile"):
    for t,D in(("old",B),("new",A)):
        f=f"{D}{n}-light-390.png"
        if os.path.exists(f): save(op(f,cap=5000,raw=True),f"pic-{n}-{t}",82)
bad=[]
for f in sorted(glob.glob(A+"*-dark-*.png")):
    g=B+os.path.basename(f)
    if os.path.exists(g):
        x,y=op(f,cap=1700),op(g,cap=1700); h=min(x.height,y.height); d=ImageChops.difference(x.crop((0,0,x.width,h)),y.crop((0,0,x.width,h))).convert("L").point(lambda v:255*(v>12))
        if x.size!=y.size or d.histogram()[255]>200: bad+=[g,f]
for k in range(0,min(len(bad),24),6): sheet(bad[k:k+6],f"darkdiff-{k//6}",390 if True else 0)

for t,D in(("old",B),("new",A)):
    for f in sorted(glob.glob(D+"hd-*.png")): save(Image.open(f),os.path.basename(f)[:-4]+"-"+t,90)
