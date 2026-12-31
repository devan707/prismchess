from PIL import Image,ImageDraw
import preview as p
R='/mnt/project-files/ludo-prism-chess/'; 
def panel(t): return p.comp('loading_dark_tall',t,0)
A,B=panel('title-black-stone'),panel('title-dark-steel'); h=1500; w=750
o=Image.new('RGB',(w*2+40+420,h),(255,255,255)); o.paste(A.resize((w,h),Image.LANCZOS),(0,0)); o.paste(B.resize((w,h),Image.LANCZOS),(w+30,0))
def rnd(i,z): i=i.resize((z,z),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(z*4,z*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,z*4,z*4),z*4*.215,fill=255); i.putalpha(m.resize((z,z),Image.LANCZOS)); return i
im=Image.open(R+'screens/app_icon_dark_1024.png'); x=w*2+60
for z,y in((380,40),(180,450),(64,660)): q=rnd(im,z); o.paste(q,(x,y),q)
d=ImageDraw.Draw(o)
for t,y,bg in(('title-black-stone',780,(8,30,24)),('title-dark-steel',920,(8,30,24)),('title-black-stone',1080,(246,246,248)),('title-dark-steel',1220,(246,246,248))):
    d.rounded_rectangle((x-10,y,x+390,y+120),14,fill=bg); q=Image.open(R+f'title/{t}_one-line.png'); q=q.resize((370,round(q.height*370/q.width)),Image.LANCZOS); o.paste(q,(x+5,y+60-q.height//2),q)
o.save(R+'title/dark-loading-screen-two-strengths.png',optimize=True); o.save('/home/user/pc/t2.png')
