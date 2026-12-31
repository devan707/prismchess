from PIL import Image,ImageChops
import sys
R='/mnt/project-files/ludo-prism-chess/'; P=R+'paint/'; q=86
def tint(n,c,al=.85): i=Image.open(P+n+'.png').convert('RGBA'); r=ImageChops.multiply(i.convert('RGB'),Image.new('RGB',i.size,c)).convert('RGBA'); r.putalpha(i.getchannel('A').point(lambda v:int(v*al))); return r
def streak(c,L):
    a,b,d=(tint('trail_brush-streak_'+k,c).resize((q,q),Image.LANCZOS) for k in('start','middle','end')); m=b.resize((max(1,L-2*q),q)); o=Image.new('RGBA',(L,q)); o.paste(a,(0,0)); o.paste(m,(q,0)); o.paste(d,(L-q,0)); return o
W_,B_=(255,92,150),(40,150,255); T=['slate','emerald','walnut','night','rose-gold','prism','crystal']; o=Image.new('RGB',(4*(q*5+10),2*(q*4+10)),'white')
def pc(b,s,p,c,x,y): i=Image.open(f'/home/user/pc/{s}{p}_{c}.png').resize((int(q*.94),)*2,Image.LANCZOS); b.alpha_composite(i,(x*q+3,y*q+3))
for k,t in enumerate(T):
    b=Image.new('RGBA',(q*5,q*4))
    for y in range(4):
        for x in range(5): b.paste(Image.open(f'/home/user/pc/tiles/{t}_{"light" if (x+y)%2==0 else "dark"}.png').resize((q,q)),(x*q,y*q))
    b.alpha_composite(streak(W_,q*4),(q//2,0)); s=streak(B_,int(q*4.2)).rotate(-45,Image.BICUBIC,expand=True); b.alpha_composite(s,(int(q*.5),int(q*.5)))if 0 else None
    b.alpha_composite(streak(B_,q*3).transpose(Image.ROTATE_270),(0,q)); i=tint('trail_blot-splat',W_).resize((int(q*1.2),)*2); b.alpha_composite(i,(int(q*1.9),int(q*1.4))); i=tint('trail_bucket-spill',B_).resize((int(q*1.5),)*2); b.alpha_composite(i,(int(q*3.25),int(q*2.1)))
    st='prism/' if t in('prism','night') else 'crystal/' if t=='crystal' else ''; pc(b,st,'N','white',4,0); pc(b,st,'R','black',0,3); pc(b,st,'Q','black',2,1); pc(b,st,'K','white',3,2); o.paste(b.convert('RGB'),((k%4)*(q*5+10),(k//4)*(q*4+10)))
o.save('t.png'); o.save(P+'preview.png')
