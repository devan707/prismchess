# anim.py name... : sprite sheets drawn by code from the finished sprites. Frames run left to right, top to bottom.
import sys,os,json,math,random
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
R='/mnt/project-files/ludo-prism-chess/'; O=R+'animations/'; os.makedirs(O,exist_ok=True); FX=R+'effects/'
INK=(18,22,40)
def spr(n): return Image.open(n if '/' in n else FX+n+'.png').convert('RGBA')
def new(w,h): return Image.new('RGBA',(w,h),(0,0,0,0))
def put(c,i,x,y,s=1,rot=0,al=1,sy=None):
    sy=s if sy is None else sy
    if s<=.01 or sy<=.01 or al<=.01: return
    q=i.resize((max(1,round(i.width*s)),max(1,round(i.height*sy))),Image.LANCZOS)
    if rot: q=q.rotate(rot,Image.BICUBIC,expand=True)
    if al<1: q.putalpha(q.getchannel('A').point(lambda v:int(v*al)))
    l=new(*c.size); l.paste(q,(round(x-q.width/2),round(y-q.height/2))); c.alpha_composite(l)
def glow(i,col,r,k=1.):
    m=i.getchannel('A').filter(ImageFilter.GaussianBlur(r)).point(lambda v:min(255,int(v*k))); g=Image.new('RGBA',i.size,col+(0,)); g.putalpha(m); g.alpha_composite(i); return g
def outline(i,w=9,col=INK):
    m=i.getchannel('A').filter(ImageFilter.MaxFilter(w)).filter(ImageFilter.GaussianBlur(.8)); o=Image.new('RGBA',i.size,col+(0,)); o.putalpha(m); o.alpha_composite(i); return o
def star(c,x,y,r,col=(255,255,255),al=1):
    s=4; n=int(r*2.4)+4; l=new(n*s,n*s); d=ImageDraw.Draw(l); m=n*s/2; p=[]
    for k in range(8):
        a=k*math.pi/4-math.pi/2; q=(r if k%2==0 else r*.26)*s; p.append((m+q*math.cos(a),m+q*math.sin(a)))
    d.polygon(p,fill=col+(int(255*al),)); put(c,l.resize((n,n),Image.LANCZOS),x,y)
def sheet(name,fr,fps,cols,note,loop=False):
    w,h=fr[0].size; rows=-(-len(fr)//cols); s=new(w*cols,h*rows)
    for i,f in enumerate(fr): s.paste(f,((i%cols)*w,(i//cols)*h))
    s.save(O+name+'.png',optimize=True)
    # preview on two squares
    pv=[]
    for f in fr+([] if loop else [fr[-1]]*6):
        b=Image.new('RGBA',(w,h),(236,231,218,255)); ImageDraw.Draw(b).rectangle([w//2,0,w,h],fill=(83,85,111,255)); b.alpha_composite(f); pv.append(b.convert('P',palette=Image.ADAPTIVE))
    pv[0].save(O+'preview_'+name+'.gif',save_all=True,append_images=pv[1:],duration=round(1000/fps),loop=0)
    J=O+'animations.json'; d=json.load(open(J)) if os.path.exists(J) else {}
    d[name]=dict(file=name+'.png',frame_width=w,frame_height=h,frames=len(fr),columns=cols,rows=rows,fps=fps,loop=loop,note=note); json.dump(d,open(J,'w'),indent=1); print(name,s.size,os.path.getsize(O+name+'.png')//1024,'KB')
ease=lambda t:1-(1-t)**3
def arrow_img():
    s=4; l=new(256*s,96*s); d=ImageDraw.Draw(l); y=48*s
    def P(p,f): d.polygon([(a*s,b*s) for a,b in p],fill=f)
    G=(222,146,32); 
    P([(38,43),(196,43),(196,53),(38,53)],(150,96,48)); P([(38,43),(196,43),(196,47),(38,47)],(196,134,70))
    for dx in(0,16,32): P([(22+dx,48),(8+dx,24),(24+dx,24),(40+dx,48)],(255,250,236)); P([(22+dx,48),(8+dx,72),(24+dx,72),(40+dx,48)],(232,220,196))
    P([(190,26),(246,48),(190,70),(202,48)],(255,226,120)); P([(202,48),(246,48),(190,70)],G)
    return outline(l.resize((256,96),Image.LANCZOS),9,(66,34,10))
def arrow():
    a=arrow_img(); fr=[]; rnd=random.Random(3); sp=[(rnd.uniform(20,150),rnd.uniform(34,94),rnd.uniform(0,1)) for _ in range(9)]
    for k in range(8):
        t=k/8; c=new(320,128); b=new(320,128); b.paste(a,(48,16)); p=.5+.5*math.sin(2*math.pi*t)
        g=glow(b,(255,190,40),16,1.5+.7*p); g2=glow(b,(255,246,190),5,1.0+.5*p); c.alpha_composite(g); c.alpha_composite(g2)
        for x,y,o in sp:
            u=(o+t)%1; star(c,x+40-60*u,y,3+7*math.sin(math.pi*u),(255,244,170),math.sin(math.pi*u))
        fr.append(c)
    fr[0].save(FX+'shot_glowing-arrow.png'); sheet('shot_glowing-arrow',fr,16,4,'Points right. Turn it to face the target and move it 90 ms a square. Loops while it flies.',True)
def bolt(rnd,x0,y0,x1,y1,j):
    p=[(x0,y0),(x1,y1)]
    for _ in range(4):
        q=[p[0]]
        for a,b in zip(p,p[1:]): q+=[((a[0]+b[0])/2+rnd.uniform(-j,j),(a[1]+b[1])/2),b]
        p=q; j*=.55
    return p
def lightning():
    W,H=256,512; gx,gy=128,430; fr=[]; hit=spr('/home/user/pc/tmp/star_ink.png')
    for k in range(12):
        c=new(W,H); rnd=random.Random(11+k//2); 
        if k<8:
            reach=[.45,.8,1,1,1,1,1,1][k]; w=[3,5,15,13,9,11,6,3][k]; al=[.8,.9,1,1,.9,1,.6,.3][k]
            l=new(W,H); d=ImageDraw.Draw(l); m=bolt(rnd,128+rnd.uniform(-20,20),0,gx,gy,46); n=max(2,int(len(m)*reach)); m=m[:n]
            br=[] if k<2 else [bolt(rnd,*m[int(n*f)],m[int(n*f)][0]+sx*rnd.uniform(50,85),m[int(n*f)][1]+rnd.uniform(70,120),18) for f,sx in((.3,1),(.5,-1),(.68,1))]
            for col,e in((INK,12),((255,205,40),4),((255,252,220),-3)):
                for q,ww in [(m,w)]+[(b,w*.5) for b in br]:
                    if ww+e>0: d.line(q,fill=col+(255,),width=max(1,round(ww+e)),joint='curve')
                    if ww+e>4:
                        for x,y in q: r=(ww+e)/2; d.ellipse((x-r,y-r,x+r,y+r),fill=col+(255,))
            l=glow(l,(255,225,90),12,1.1); put(c,l,W/2,H/2,1,0,al)
        if k>=2:
            t=(k-2)/9; put(c,hit,gx,gy-6,(.30+.40*ease(min(1,t*2.4)))*(1 if t<.45 else max(0,1-(t-.45)/.5)),k*9)
            for a in range(7):
                an=a*math.pi*2/7+.3; r=30+85*ease(t); star(c,gx+r*math.cos(an),gy+r*math.sin(an)*.8,12*(1-t),(255,240,140),1-t*.6)
        fr.append(c)
    fr.append(new(W,H)); sheet('fx_lightning-strike',fr[:12],20,6,'One square wide, two squares tall. Put its lower half on the target square. Hide the captured piece on frame 4.')
def explosion():
    S=384; m=S/2; ex,sm,hs,ch=spr('fx_explosion'),spr('fx_smoke'),spr('/home/user/pc/tmp/star_ink.png'),spr('hit_stone-chips'); fr=[]; rnd=random.Random(5); pf=[(i*2*math.pi/6+rnd.uniform(-.3,.3),rnd.uniform(.55,.85)) for i in range(6)]
    for k in range(14):
        t=k/13; c=new(S,S)
        if k>=4:
            u=(k-4)/9
            for a,s in pf: put(c,sm,m+math.cos(a)*(40+72*ease(u)),m+math.sin(a)*(40+64*ease(u))-26*u,s*(.45+.35*ease(u))*(1-.35*u),a*40+u*50,min(1,(1-u)*1.6))
        if k<=1: put(c,hs,m,m,[.45,.9][k],k*15)
        if 1<=k<=8:
            u=(k-1)/7; put(c,ex,m,m,.45+.95*ease(u),u*20,1 if u<.55 else max(0,1-(u-.55)/.45))
            if k<=4: put(c,hs,m,m,[.8,.7,.5,.3][k-1],k*20,.9)
        if 2<=k<=11:
            u=(k-2)/9
            for a in range(9):
                an=a*math.pi*2/9+.2; r=30+140*ease(u); x,y=m+r*math.cos(an),m+r*math.sin(an)+50*u*u; e=9*(1-u)+2; ImageDraw.Draw(c).ellipse((x-e,y-e,x+e,y+e),fill=(255,150,40) if a%2 else (70,60,64),outline=INK,width=3)
        fr.append(c)
    sheet('fx_explosion',fr,20,7,'1.5 squares wide, centered on the target square. Hide the captured piece on frame 4.')
def chomp():
    up,lo=spr('/home/user/pc/tmp/eb_3.png'),spr('/home/user/pc/tmp/eb_4.png'); S=320; m=S/2
    up,lo=lo,up; k0=210/max(up.width,lo.width); fr=[]
    gap=[118,122,126,120,40,-40,-52,-52,-46,-50,-10,40]; al=[.5,.9,1,1,1,1,1,1,1,1,.7,.25]
    for k in range(12):
        c=new(S,S); g=gap[k]; sh=0 if k not in(5,6,7) else [6,-6,4][k-5]
        put(c,lo,m+sh,m+lo.height*k0/2+g/2-8,k0,0,al[k]); put(c,up,m+sh,m-up.height*k0/2-g/2+8,k0,0,al[k])
        if 5<=k<=10:
            u=(k-5)/5
            for i in range(8):
                an=i*math.pi/4+.4; r=70+75*ease(u); x,y=m+r*math.cos(an),m+r*math.sin(an)*.7+30*u*u; e=8*(1-u)+2; ImageDraw.Draw(c).ellipse((x-e,y-e,x+e,y+e),fill=(255,247,230),outline=(4,48,36),width=3)
        fr.append(c)
    sheet('fx_chomp',fr,20,6,'1.25 squares wide, centered. For jump then chomp: play the Jump movement first, then this on landing. Hide the captured piece on frame 6.')
def shark():
    T='/home/user/pc/tmp/'; fin,op,cl,sp=[spr(T+f'sb_{k}.png') for k in range(4)]; grin=spr(T+'sa_1.png'); S=384; m=S/2; base=300; k0=250/op.width; fr=[]
    def cut(i,x,y,s,sy=None,rot=0,al=1,clip=base+44):   # show only what is above the water line
        l=new(S,S); put(l,i,x,y,s,rot,al,sy); a=np.asarray(l).copy(); a[clip:,:,3]=0; return Image.fromarray(a)
    def ring(c,r,a):
        if a<=0: return
        l=new(S*2,S*2); d=ImageDraw.Draw(l); X,Y=m*2,base*2; q=r*2
        d.ellipse((X-q,Y-q*.30,X+q,Y+q*.30),fill=(116,208,240,int(255*a)),outline=INK+(int(255*a),),width=11); d.ellipse((X-q*.62,Y-q*.17,X+q*.62,Y+q*.17),fill=(168,230,250,int(255*a))); c.alpha_composite(l.resize((S,S),Image.LANCZOS))
    P=[('fin',-86),('fin',-30),('fin',22),('up',.35),('up',.8),('open',1.08),('open',1.0),('bite',.86),('chew',1.0),('chew2',.93),('grin',1.0),('grin',.98),('down',.6),('down',.25),('end',0),('end',1)]
    for n,(w,v) in enumerate(P):
        c=new(S,S); R=[60,78,92,120,138,146,146,146,146,146,146,144,134,112,74,30][n]; ring(c,R,(1 if n<15 else .5) if n>2 else 0)
        if w=='fin': put(c,fin,m+v,base-30-(6 if n==1 else 0),.62*k0*1.35)
        elif w in('up','open'): h=op.height*k0*v; c.alpha_composite(cut(op,m,base+30-h/2,k0*(1.06 if w=='up' else 1),k0*v,clip=base+30))
        elif w=='bite': h=cl.height*k0*v; c.alpha_composite(cut(cl,m,base+30-h/2,k0*1.10,k0*v))
        elif w in('chew','chew2'): h=cl.height*k0*v; c.alpha_composite(cut(cl,m,base+30-h/2,k0*(1.0 if w=='chew' else 1.06),k0*v,rot=0))
        elif w=='grin': h=grin.height*k0*v; c.alpha_composite(cut(grin,m,base+30-h/2,k0*.96,k0*v))
        elif w=='down': h=cl.height*k0; c.alpha_composite(cut(cl,m,base+30-h/2+h*(1-v),k0,clip=base+16))
        # drops of water
        for t0,cnt,far in((3,9,1.),(7,7,.8),(12,8,.7)):
            u=(n-t0+1.2)/5
            if 0<=u<=1:
                for a in range(cnt):
                    an=math.pi*(a+.5)/cnt; x=m+math.cos(an)*(60+95*far*u); y=base-20-math.sin(an)*(150*far*u)+190*far*u*u; e=(10-5*u)*(1.2 if a%2 else .8); ImageDraw.Draw(c).ellipse((x-e,y-e*1.25,x+e,y+e),fill=(140,218,246),outline=INK,width=3)
        fr.append(c)
    sheet('fx_shark',fr,14,8,'1.5 squares wide. Center it on the target square. The captured piece goes under the water on frame 8, so hide it there. No blood.')
PASTEL=[(255,150,160),(255,206,130),(255,240,150),(150,236,180),(140,214,255),(180,170,255),(236,160,250)]
def dot(c,x,y,r,col,al=1,line=0):
    if r<.6 or al<=0: return
    k=4; n=int(2*r)+8; l=new(n*k,n*k); d=ImageDraw.Draw(l); m=n*k/2; R_=r*k
    if line: d.ellipse((m-R_-line*k,m-R_-line*k,m+R_+line*k,m+R_+line*k),fill=INK+(255,))
    d.ellipse((m-R_,m-R_,m+R_,m+R_),fill=col+(255,)); put(c,l.resize((n,n),Image.LANCZOS),x,y,1,0,al)
def sparkle(name,N,cnt,far,big,note,ring=False,seed=2):
    S=256 if not big else 384; m=S/2; rnd=random.Random(seed); P=[(rnd.uniform(0,2*math.pi),rnd.uniform(.35,1),rnd.uniform(9,21 if not big else 30),rnd.choice(PASTEL),rnd.uniform(0,.35)) for _ in range(cnt)]; fr=[]
    for k in range(N):
        t=k/(N-1); c=new(S,S)
        if ring:
            r=m*.95*ease(t); a=max(0,1-t*1.15); l=new(S*2,S*2); d=ImageDraw.Draw(l); R_=r*2
            for j,col in enumerate(PASTEL): q=R_-j*5*(1-t*.5); d.ellipse((S-q,S-q,S+q,S+q),outline=col+(int(255*a),),width=7) if q>2 else None
            c.alpha_composite(l.resize((S,S),Image.LANCZOS)); 
            if t<.35: dot(c,m,m,m*.42*(1-t/.35)+4,(255,255,255),.9*(1-t/.4))
        for a,q,r,col,o in P:
            u=(t-o)/(1-o)
            if 0<=u<=1:
                x=m+math.cos(a+u*1.1)*q*far*ease(u); y=m+math.sin(a+u*1.1)*q*far*ease(u)-18*u; z=r*math.sin(math.pi*min(1,u*1.05+.05)); star(c,x,y,z*1.35,INK,.8) if z>3 else None; star(c,x,y,z,col,1); star(c,x,y,z*.5,(255,255,255),1)
        fr.append(c)
    sheet(name,fr,18,6,note)
def wizard():
    sparkle('fx_wizard-sparkle',12,16,96,False,'1 square. Play on the Wizard when it moves, at both squares.')
    sparkle('fx_wizard-burst',14,34,165,True,'1.5 squares. Play on the target square when the Wizard captures. Hide the captured piece on frame 4.',True,6)
def dust():
    sm=spr('fx_smoke'); a=np.asarray(sm).copy().astype(float); a[...,:3]=a[...,:3]*np.array([1.18,1.05,.84]); tan=Image.fromarray(a.clip(0,255).astype('uint8')); fr=[]
    for k in range(9):
        t=k/8; c=new(256,128)
        for sd in(-1,1):
            for j,(q,z) in enumerate(((1,.20),(.62,.26),(.28,.17))): put(c,tan,128+sd*(22+88*q*ease(t)),98-26*ease(t)*(.4+j*.3),z*(.55+.6*ease(t))*(1-.45*t),sd*40*t,min(1,(1-t)*1.8))
        fr.append(c)
    sheet('fx_dust-puff',fr,18,5,'1 square wide, half a square tall. Sits on the bottom edge of the square where a piece lands.')
def fire():
    W,H=512,192; fr=[]; rnd=random.Random(8); P=[(rnd.uniform(0,1),rnd.uniform(-1,1),rnd.uniform(.75,1.25)) for _ in range(46)]
    for k in range(14):
        c=new(W,H); T=k/13; reach=min(1,T/.35); end=max(0,(T-.62)/.38)
        L=[]
        for o,s,z in P:
            u=(o+T*2.1)%1
            if u<=reach and u>=end*1.02: L.append((u,s,z))
        for col,sc,ln in(((255,92,30),1.,3),((255,160,40),.70,0),((255,232,120),.40,0)):
            for u,s,z in L: x=26+u*440; y=H/2+s*u*58; r=(9+33*math.sin(math.pi*min(1,u*.78+.10)))*z*sc*(1-.35*end); dot(c,x,y,r,col,1,ln)
        fr.append(c)
    sheet('fx_dragon-fire',fr,18,4,'2 squares long, points right from its left edge. Put the left edge on the Dragon, turn and stretch it to the target. Hide the captured piece on frame 6.')
def raise_():
    W,H=256,384; fr=[]; rnd=random.Random(3); P=[(rnd.uniform(-70,70),rnd.uniform(0,.45),rnd.uniform(5,13),rnd.uniform(0,6)) for _ in range(22)]
    for k in range(16):
        t=k/15; c=new(W,H); a=math.sin(math.pi*min(1,t*1.02)); l=new(W*2,H*2); d=ImageDraw.Draw(l); R_=92*2*ease(min(1,t*2.4)); X,Y=W,2*(H-58)
        for j,col in enumerate(((20,60,40),(60,220,120),(190,255,200))): q=R_-j*10; d.ellipse((X-q,Y-q*.34,X+q,Y+q*.34),fill=col+(int(235*a),)) if q>2 else None
        d.ellipse((X-R_*.62,Y-R_*.2,X+R_*.62,Y+R_*.2),fill=(16,34,32,int(255*a))) if R_>4 else None
        q=l.resize((W,H),Image.LANCZOS); c.alpha_composite(q); b=np.zeros((H,W,4)); yy,xx=np.mgrid[0:H,0:W]; hgt=250*ease(min(1,t*1.8)); col=np.clip(1-np.abs(xx-W/2)/(66+.10*(H-58-yy)),0,1)*np.clip((yy-(H-58-hgt))/90,0,1)*(yy<H-58); b[...,:3]=(120,255,170); b[...,3]=255*.62*a*col; c.alpha_composite(Image.fromarray(b.clip(0,255).astype('uint8')))
        for x,o,r,p in P:
            u=(t-o)/.55
            if 0<=u<=1: dot(c,W/2+x*(1-.4*u)+10*math.sin(p+u*6),H-60-235*u,r*(1-u*.7),(170,255,190),1,2)
        fr.append(c)
    sheet('fx_necromancer-raise',fr,16,8,'1 square wide, 1.5 tall. Its bottom sits on the square. Fade the raised piece in from below on frames 5 to 11.')
def portal():
    S=320; m=S/2; fr=[]; pv=Image.open(R+'set-2-prism/pieces/T_portal_white.png')
    for k in range(14):
        t=k/13; op=ease(min(1,t/.4)) if t<.7 else 1-ease((t-.7)/.3); c=new(S,S); K=3; l=new(S*K,S*K); d=ImageDraw.Draw(l); M=m*K; R_=132*K*op
        if R_>6:
            d.ellipse((M-R_-8*K,M-R_-8*K,M+R_+8*K,M+R_+8*K),fill=INK+(255,)); d.ellipse((M-R_,M-R_,M+R_,M+R_),fill=(70,44,130,255))
            for arm in range(7):
                p=[]; q2=[]
                for j in range(40): u=j/39; a=arm*2*math.pi/7+u*3.6-t*7; w=.42*(u**.9); r=R_*.97*u; p.append((M+r*math.cos(a-w/2),M+r*math.sin(a-w/2))); q2.append((M+r*math.cos(a+w/2),M+r*math.sin(a+w/2)))
                d.polygon(p+q2[::-1],fill=PASTEL[arm]+(255,))
            d.ellipse((M-R_*.16,M-R_*.16,M+R_*.16,M+R_*.16),fill=(255,255,255,255)); d.ellipse((M-R_,M-R_,M+R_,M+R_),outline=(255,255,255,255),width=5*K)
        c.alpha_composite(l.resize((S,S),Image.LANCZOS))
        for j in range(8): a=j*math.pi/4+t*2; r=(140+14*math.sin(t*9+j))*op; star(c,m+r*math.cos(a),m+r*math.sin(a),11*op,(255,255,255),.95)
        fr.append(c)
    sheet('fx_portal-open',fr,16,7,'1.25 squares. Play under the piece at both ends. Shrink the piece into it on frames 5 to 8, and grow it out at the other end.')
def charge():
    W,H=512,256; fr=[]; rnd=random.Random(4); L=[(rnd.uniform(26,H-26),rnd.uniform(120,300),rnd.uniform(0,1),rnd.uniform(5,11),rnd.choice(PASTEL+[(255,255,255)]*4)) for _ in range(16)]; sm=spr('fx_smoke')
    for k in range(8):
        t=k/8; c=new(W,H); K=2; l=new(W*K,H*K); d=ImageDraw.Draw(l)
        for y,le,o,w,col in L:
            u=(o+t)%1; x=W*1.15-u*(W*1.3+le); al=int(235*math.sin(math.pi*min(1,max(0,u)))); d.polygon([((x)*K,(y-w/2)*K),((x+le)*K,y*K),((x)*K,(y+w/2)*K),((x-16)*K,y*K)],fill=col+(al,))
        c.alpha_composite(l.resize((W,H),Image.LANCZOS))
        for j in range(5): u=(j/5+t)%1; put(c,sm,W*.80-u*W*.72,H-40-18*u-(j%2)*10,.18+.26*u,u*90,(1-u)*.95)
        fr.append(c)
    sheet('fx_juggernaut-charge',fr,20,4,'2 squares wide. Streams left, behind a piece moving right. Loop it while the Juggernaut moves, turned to its direction.',True)
def boulder():
    b=spr('shot_boulder'); fr=[]
    for k in range(8): c=new(192,192); put(c,b,96,96,.66,-k*45); fr.append(c)
    sheet('shot_spinning-boulder',fr,14,8,'Loops while it flies along a high arc, 90 ms a square. On landing play hit_stone-chips. The Trebuchet tilts back 8 degrees for 120 ms, then forward 12 degrees as it lets go.',True)
for n in sys.argv[1:]: globals()[n if n!='raise' else 'raise_']()
