# scene.py : full-screen rainbow scenes built from the finished pieces (loading, opening, menu, win, loss, draw, pause). No credits.
import sys,os,math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
O='/mnt/project-files/ludo-prism-chess/screens/'; PC='/home/user/pc/'
PAL=np.array([(255,150,160),(255,196,150),(255,232,160),(170,240,190),(150,214,255),(176,176,255),(222,170,250)],float)
BASE=np.array([11,61,46.])   # the app's own green, #0B3D2E
def rb(t):
    t=np.clip(t,0,.9999)*(len(PAL)-1); i=np.floor(t).astype(int); f=(t-i)[...,None]; f=np.clip((f-.5)*1.7+.5,0,1); f=f*f*(3-2*f); return PAL[i]*(1-f)+PAL[i+1]*f
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def piece(set_,p,side):
    h=PC+f'{set_}_hi/{p}_{side}.png'
    if os.path.exists(h):
        i=Image.open(h).convert('RGBA'); n=1040 if p!='J' else max(1040,i.width); c=Image.new('RGBA',(n,1040),(0,0,0,0)); c.paste(i,((n-i.width)//2,1040-i.height)); return c.resize((round(n/2.03),512),Image.LANCZOS) if 0 else i
    d={'emerald':''}.get(set_,set_+'/'); return Image.open(PC+d+f'{p}_{side}.png').convert('RGBA').copy()
class S:
    def __init__(s,W,H,hor,px,py,pr,near,spread,dim=1.,base=BASE):
        s.W,s.H=W,H; s.hor,s.near=hor*H,near*H; s.cx=px*W; s.py=py*H; s.pr=pr; s.spread=spread; s.dim=dim
        y,x=np.mgrid[0:H,0:W].astype(np.float32); s.x,s.y=x,y
        r=np.hypot((x-s.cx)/(.75*max(W,H*.7)),(y-s.py*1.05)/(.62*H)); bg=base*(1.12-.62*ss(0,1.1,r))[...,None]
        s.im=bg.astype(np.float32)
    def add(s,col,a): s.im=s.im*(1-a[...,None])+col*a[...,None]
    def light(s,k=1.):
        y0=s.py+s.pr*.55; dy=np.maximum(s.y-y0,1); half=s.pr*.62+dy*s.spread; u=(s.x-s.cx)/half/2+.5; s.u=u
        e=np.minimum(u,1-u)*half*2; m=ss(-6,30,e)*(s.y>y0)*k; fall=.72+.20*ss(s.py,s.hor,s.y)
        s.add(rb(u),m*fall*(s.y<s.hor)); g=np.exp(-((s.x-s.cx)**2+(s.y-s.py)**2)/(2*(s.pr*1.9)**2))*.42*k; s.add(np.array([190,245,225.]),g)
        s.hal=np.exp(-np.maximum(-e,0)/(s.W*.05))*(s.y>y0)*(s.y<s.hor)*.16*k; s.add(np.array([200,240,225.]),s.hal*(e<0))
    def board(s,cols,rows,wide,k=1.):
        # perspective plane: row lines get closer near the horizon
        yy=np.clip((s.y-s.hor)/(s.near-s.hor),0,1); z=1/(.18+.82*yy); z0,z1=1/.18,1.; v=(z0-z)/(z0-z1)
        sc=.18+.82*yy; farw=wide*s.W*.5; u=(s.x-s.cx)/(farw*sc)
        s.proj=lambda c,r:(s.cx+c*farw*(1/(z0-(r)*(z0-z1))),s.hor+((1/(z0-r*(z0-z1)))-.18)/.82*(s.near-s.hor))
        on=(s.y>=s.hor)*(s.y<=s.near)*(1-ss(1-.0035/np.maximum(sc,.2),1,np.abs(u))); cu=(u+1)/2*cols; cv=v*rows; chk=(np.floor(cu)+np.floor(cv))%2
        ru=rb((s.x-s.cx)/(farw*np.maximum(sc,.35))/2*.98+.5); lightc=ru*.58+255*.42; darkc=ru*.80+np.array([70,120,140.])*.20-12; c=np.where(chk[...,None]<1,lightc,darkc)
        a=on*.94*k; s.add(c,a)
        lw=1.4*sc+.6; gu=np.abs(cu-np.round(cu))*farw*sc*2/cols; dv=np.gradient(cv,axis=0)+1e-6; gv=np.abs(cv-np.round(cv))/np.abs(dv)
        ln=on*np.maximum(1-ss(lw,lw+1.5,gu),1-ss(lw,lw+1.5,gv)); s.add(np.array([255,255,255.]),ln*.75*k)
        # glossy streak and glass edge
        s.add(np.array([255,255,255.]),on*np.exp(-((s.x-s.cx)/(s.pr*.9*sc+20))**2)*.26*k)
        th=s.H*.016; ed=(s.y>s.near)*(s.y<s.near+th)*(np.abs((s.x-s.cx)/farw)<=1); s.add(ru*.55+np.array([120,190,180.])*.45,ed*.85*k)
        gl=np.exp(-np.maximum(s.y-s.near-th,0)/(s.H*.035))*(s.y>s.near+th); s.add(ru*.5+np.array([60,170,130.])*.5,gl*.34*k)
        hz=np.exp(-np.abs(s.y-s.hor)/(s.H*.012)); s.add(np.array([255,255,255.]),hz*.35*k*(np.abs(s.x-s.cx)<farw))
    def pil(s): s.p=Image.fromarray(np.clip(s.im,0,255).astype('uint8')).convert('RGBA'); return s
    def prism(s,al=1.):
        k=3; r=s.pr; n=int(r*3); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); m=n*k/2; P=lambda a,b:(m+a*r*k,m+b*r*k)
        top,L_,R_,F,B=P(0,-1.02),P(-.92,.34),P(.92,.34),P(.0,.52),P(0,.98)
        q=[([top,L_,P(-.36,.50)],(246,255,255,205)),([top,P(-.36,.50),F],(214,240,240,190)),([top,F,P(.36,.50)],(232,236,255,190)),([top,P(.36,.50),R_],(196,214,240,200)),([L_,P(-.36,.50),B],(255,214,222,215)),([P(-.36,.50),F,B],(255,240,196,215)),([F,P(.36,.50),B],(200,246,214,215)),([P(.36,.50),R_,B],(204,206,255,215))]
        for p,c in q: d.polygon(p,fill=c)
        d.polygon([P(-.06,-.80),P(-.60,.30),P(-.42,.40)],fill=(255,255,255,150))
        w=max(2,int(r*.022*k))
        for p,_ in q: d.line(p+[p[0]],fill=(255,255,255,235),width=w,joint='curve')
        d.line([top,L_,B,R_,top],fill=(255,255,255,255),width=int(w*1.7),joint='curve')
        l=l.resize((n,n),Image.LANCZOS); g=l.getchannel('A').filter(ImageFilter.GaussianBlur(r*.22)).point(lambda v:int(v*.62)); G=Image.new('RGBA',l.size,(240,255,250,0)); G.putalpha(g); G.alpha_composite(l)
        if al<1: G.putalpha(G.getchannel('A').point(lambda v:int(v*al)))
        s.p.alpha_composite(G,(int(s.cx-n/2),int(s.py-n/2))); 
        for a,b,t in((.62,-.78,.20),(-.86,-.34,.13),(.98,-.12,.10)): s.star(s.cx+a*r,s.py+b*r,t*r)
        return s
    def star(s,x,y,r,col=(255,255,255)):
        k=4; n=int(r*2.4)+6; l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); m=n*k/2
        d.polygon([(m+(r if i%2==0 else r*.18)*k*math.cos(i*math.pi/4-math.pi/2),m+(r if i%2==0 else r*.18)*k*math.sin(i*math.pi/4-math.pi/2)) for i in range(8)],fill=col+(245,))
        l=l.resize((n,n),Image.LANCZOS); g=l.filter(ImageFilter.GaussianBlur(r*.25)); s.p.alpha_composite(g,(int(x-n/2),int(y-n/2))) if 0<=x-n/2 and 0<=y-n/2 else None; s.p.alpha_composite(l,(int(x-n/2),int(y-n/2))) if 0<=x-n/2 and 0<=y-n/2 else None
    def place(s,set_,pid,side,x,y,size,rot=0,flip=False,refl=.30,al=1.):
        i=piece(set_,pid,side)
        if flip: i=i.transpose(Image.FLIP_LEFT_RIGHT)
        b=i.getchannel('A').getbbox(); i=i.crop(b); k=size/(1055 if max(i.size)>600 or i.height>600 else 512); i=i.resize((max(1,round(i.width*k)),max(1,round(i.height*k))),Image.LANCZOS)
        if rot: i=i.rotate(rot,Image.BICUBIC,expand=True)
        def paste(im,px,py):
            l=Image.new('RGBA',s.p.size,(0,0,0,0)); l.paste(im,(int(px),int(py))); s.p.alpha_composite(l)
        if refl and not rot:
            f=i.transpose(Image.FLIP_TOP_BOTTOM); a=np.asarray(f).astype(float).copy(); a[...,3]*=refl*np.clip(1-np.arange(f.height)/(f.height*.55),0,1)[:,None]; paste(Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(size/260)),x-i.width/2,y-size*.012)
        sh=Image.new('RGBA',s.p.size,(0,0,0,0)); ImageDraw.Draw(sh).ellipse((x-i.width*.46,y-size*.05,x+i.width*.46,y+size*.035),fill=(10,40,50,92)); s.p.alpha_composite(sh.filter(ImageFilter.GaussianBlur(size*.018)))
        if set_=='stone' and side=='black':   # a clean steel line so black stone holds on a dark board
            q=Image.new('RGBA',(i.width+12,i.height+12),(0,0,0,0)); q.paste(i,(6,6)); w=5 if size<360 else 7; o=Image.new('RGBA',q.size,(178,198,208,255)); o.putalpha(q.getchannel('A').filter(ImageFilter.MaxFilter(w)).filter(ImageFilter.GaussianBlur(.7))); o.alpha_composite(q); i=o; y=y+6
        if al<1: i.putalpha(i.getchannel('A').point(lambda v:int(v*al)))
        paste(i,x-i.width/2,y-i.height)
    def save(s,n,q=84):
        im=s.p.convert('RGB'); im.save(O+n+'.webp',quality=q,method=6); im.save(O+n+'.png',optimize=True); print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB webp',os.path.getsize(O+n+'.png')//1024,'KB png'); return im
os.makedirs(O,exist_ok=True)
def loading_tall():
    W,H=1080,2160; s=S(W,H,.55,.5,.325,175,.85,.80); s.light(); s.board(8,8,2.7); s.pil().prism()
    for p,x,y,z in(('V',.155,.625,215),('B',.325,.62,200),('Q',.5,.615,205),('L',.675,.625,215),('T',.845,.625,205)): s.place('prism',p,'black',x*W,y*H,z)
    for p,x,y,z in(('N',.155,.735,300),('K',.325,.722,300),('W',.675,.722,315),('R',.845,.735,285)): s.place('prism',p,'white',x*W,y*H,z)
    s.place('prism','D','white',.5*W,.835*H,440)
    return s.save('loading_tall')
def loading_wide():
    W,H=1920,1080; s=S(W,H,.50,.5,.30,122,.885,1.55); s.light(); s.board(16,8,1.75); s.pil().prism()
    for p,x,y,z in(('V',.345,.60,150),('B',.455,.60,140),('L',.545,.60,150),('T',.655,.60,145)): s.place('prism',p,'black',x*W,y*H,z)
    for p,x,y,z in(('R',.185,.735,235),('N',.285,.735,255),('Q',.42,.73,255),('W',.58,.73,265),('A',.705,.735,250),('TR',.80,.735,235)): s.place('prism',p,'white',x*W,y*H,z)
    for p,x,y,z in(('D',.352,.87,330),('K',.50,.87,340),('M',.645,.87,320)): s.place('prism',p,'white',x*W,y*H,z)
    return s.save('loading_wide')
SP=[(.12,.08,.45,.35,(255,170,160),.62),(.88,.12,.40,.35,(255,208,130),.58),(.92,.55,.50,.40,(150,232,180),.52),(.50,.95,.55,.45,(160,178,255),.62),(.08,.78,.45,.40,(238,160,245),.56)]
def pastel(W,H,k=1.,base=(252,250,246),facet=0,diamonds=0):
    y,x=np.mgrid[0:H,0:W].astype(np.float32); im=np.ones((H,W,3),np.float32)*np.array(base,float)
    for a,b,rx,ry,c,o in SP:
        q=np.hypot((x/W-a)/rx,(y/H-b)/ry); m=(o*k*(1-ss(0,1.15,q)))[...,None]; im=im*(1-m)+np.array(c,float)*m
    if diamonds:
        d=max(W,H)/9; u=((x+y)/d)%1; v=((x-y)/d)%1; chk=((np.floor((x+y)/d)+np.floor((x-y)/d))%2); im=im*(1-chk[...,None]*.5*diamonds)+(im*.90+22)*(chk[...,None]*.5*diamonds)
        l=np.maximum(1-ss(0,.012,np.minimum(u,1-u)),1-ss(0,.012,np.minimum(v,1-v)))*diamonds; im=im*(1-l[...,None])+255*l[...,None]
    return im
def opening(W,H,n,tall):
    s=S(W,H,.55 if tall else .50,.5,.335 if tall else .30,175 if tall else 122,.85 if tall else .885,.80 if tall else 1.55); s.im=pastel(W,H,1.05); 
    hz=ss(.0,1.,s.y/s.hor)*(s.y<s.hor); s.add(np.array([255,255,255.]),hz*.25); s.light(1.); s.board(8 if tall else 16,8,2.7 if tall else 1.75); s.pil().prism()
    if tall:
        for p,x,y,z in(('T',.155,.625,205),('E',.325,.62,205),('G',.5,.615,195),('H',.675,.62,205),('V',.845,.625,210)): s.place('prism',p,'white',x*W,y*H,z)
        for p,x,y,z in(('A',.165,.735,285),('S',.38,.722,290),('M',.60,.722,310),('TR',.82,.735,275)): s.place('prism',p,'black',x*W,y*H,z)
        s.place('prism','Q','white',.27*W,.835*H,430); s.place('prism','D','black',.71*W,.835*H,430)
    else:
        for p,x,y,z in(('G',.345,.60,145),('H',.455,.60,145),('E',.545,.60,150),('S',.655,.60,145)): s.place('prism',p,'white',x*W,y*H,z)
        for p,x,y,z in(('V',.185,.735,240),('N',.285,.735,255),('B',.425,.73,250),('W',.575,.73,265),('T',.705,.735,240),('TR',.80,.735,235)): s.place('prism',p,'white' if x<.5 else 'black',x*W,y*H,z)
        for p,x,y,z,c in(('Q',.352,.87,330,'white'),('Z',.50,.87,330,'white'),('D',.648,.87,325,'black')): s.place('prism',p,c,x*W,y*H,z)
    return s.save(n)
def opening_tall(): opening(1080,2160,'opening_tall',1)
def opening_wide(): opening(1920,1080,'opening_wide',0)
def bg(W,H,n,k,dark=0,dia=.5):
    im=pastel(W,H,k,diamonds=dia)
    if dark: im=im*.0+(np.array([44,42,66.])*.80+im*.10+(im-im.min((0,1)))*.10)
    Image.fromarray(np.clip(im,0,255).astype('uint8')).save(O+n+'.webp',quality=88,method=6); Image.fromarray(np.clip(im,0,255).astype('uint8')).save(O+n+'.png'); print(n)
def backgrounds():
    for W,H,t in((1080,2160,'tall'),(1920,1080,'wide')): bg(W,H,'menu_background_'+t,1.05,0,.55); bg(W,H,'game_background_light_'+t,.6,0,.35); bg(W,H,'game_background_dark_'+t,1.,1,.35)
def confetti(s,n,seed,y1):
    import random; q=random.Random(seed); l=Image.new('RGBA',s.p.size,(0,0,0,0)); d=ImageDraw.Draw(l); W,H=s.p.size; u=min(W,H)/1080
    for _ in range(n):
        x,y=q.uniform(0,W),q.uniform(0,y1*H); a=q.uniform(0,6.28); w,h=q.uniform(9,17)*u,q.uniform(16,30)*u; c=tuple(int(v) for v in PAL[q.randrange(7)])
        p=[(x+i*w/2*math.cos(a)-j*h/2*math.sin(a),y+i*w/2*math.sin(a)+j*h/2*math.cos(a)) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]; d.polygon(p,fill=c+(235,),outline=(60,50,90,200))
    s.p.alpha_composite(l)
def extra(s,f,x,y,z,rot=0):
    i=Image.open(f).convert('RGBA'); i=i.crop(i.getchannel('A').getbbox()); k=z/max(i.size); i=i.resize((int(i.width*k),int(i.height*k)),Image.LANCZOS)
    if rot: i=i.rotate(rot,Image.BICUBIC,expand=True)
    l=Image.new('RGBA',s.p.size,(0,0,0,0)); l.paste(i,(int(x-i.width/2),int(y-i.height/2))); s.p.alpha_composite(l)
def laurel(s,x,y,r):
    k=2; n=int(r*2.6); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); m=n*k/2; R=r*k
    def leaf(a,rr,tilt,L):
        cx,cy=m+rr*math.cos(a),m+rr*math.sin(a); th=a+tilt; p=[]
        for t in np.linspace(0,1,15): w=math.sin(math.pi*t**.8)*L*.24; p.append((t*L,w))
        p=p+[(q[0],-q[1]) for q in p[::-1]]; return [(cx+u*math.cos(th)-v*math.sin(th),cy+u*math.sin(th)+v*math.cos(th)) for u,v in p]
    for sd in(1,-1):
        for i in range(9):
            a=math.radians(100+i*17); 
            for inn in(0,1):
                q=leaf(a,R*(.97 if not inn else .90),math.radians(52 if not inn else 118),R*(.40-.012*i)); 
                if sd<0: q=[(2*m-u,v) for u,v in q]
                d.polygon(q,fill=(255,214,96) if not inn else (232,170,52)); d.line(q+[q[0]],fill=(86,58,16),width=max(2,int(R*.016)),joint='curve')
    l=l.resize((n,n),Image.LANCZOS); g=l.filter(ImageFilter.GaussianBlur(r*.05)); L=Image.new('RGBA',s.p.size,(0,0,0,0)); L.paste(g,(int(x-n/2),int(y-n/2))); s.p.alpha_composite(L); L=Image.new('RGBA',s.p.size,(0,0,0,0)); L.paste(l,(int(x-n/2),int(y-n/2))); s.p.alpha_composite(L)
MK='/mnt/project-files/ludo-prism-chess/markers/'
def result(kind,W,H,t):
    tall=t=='tall'; near=.80 if tall else .90; hor=.56 if tall else .55; m=W/1080 if tall else H/1080
    base=dict(win=BASE,loss=np.array([38,40,70.]),draw=np.array([44,52,84.]),pause=np.array([30,30,58.]))[kind]
    s=S(W,H,hor,.5,.20 if tall else .13,120 if tall else 88,near,.95 if tall else 1.8,base=base); 
    k=dict(win=1.,loss=.42,draw=.8,pause=.30)[kind]; s.light(k); s.board(8 if tall else 14,6,2.4 if tall else 1.7,dict(win=1,loss=.62,draw=.9,pause=.5)[kind]); s.pil().prism(dict(win=1,loss=.55,draw=.9,pause=.5)[kind])
    cy=.755 if tall else .86; z=(640 if tall else 520)*m
    if kind=='win':
        confetti(s,150 if tall else 170,4,.60); 
        for p,x,q in(('N',.15,.42),('Q',.32,.44),('W',.68,.46),('R',.85,.42)): s.place('prism',p,'white',x*W if tall else (.5+(x-.5)*.95)*W,(.655 if tall else .72)*H,z*q)
        laurel(s,.5*W,cy*H-z*.44,z*.60); s.place('prism','K','white',.5*W,cy*H,z); confetti(s,26,9,.8)
    elif kind=='loss':
        for p,x,q in(('P',.16,.40),('N',.84,.44)): s.place('prism',p,'black',x*W,(.655 if tall else .72)*H,z*q)
        s.place('prism','K','white',.47*W,(cy+.012)*H,z*.92,rot=72,refl=0); extra(s,MK+'marker_loss-broken-crown.png',(.80 if tall else .68)*W,(cy-.03)*H,z*.30,-12)
    elif kind=='draw':
        a=.30 if tall else .39; s.place('prism','K','white',a*W,cy*H,z*.92); s.place('prism','K','black',(1-a)*W,cy*H,z*.92); extra(s,MK+'marker_draw-flags.png',.5*W,(cy-.36 if tall else cy-.44)*H+ (z*.1),z*.36)
    else:
        s.place('prism','N','white',.5*W,cy*H,z*.80); s.place('prism','P','black',(.22 if tall else .34)*W,(cy-.02)*H,z*.50); s.place('prism','P','black',(.78 if tall else .66)*W,(cy-.02)*H,z*.50)
        v=Image.new('RGBA',s.p.size,(20,20,44,96)); s.p.alpha_composite(v)
    return s.save(f'{kind}_{t}')
def store(W,H,n):
    s=S(W,H,.50,.5,.24,int(H*.13),.90,1.5); s.im=pastel(W,H,1.15); s.light(); s.board(16,8,1.75); s.pil().prism(); q=H/1080
    for i,(p,x) in enumerate((('G',.34),('B',.43),('T',.57),('H',.66))): s.place('prism',p,'white' if x<.5 else 'black',x*W,.61*H,170*q)
    for p,x in(('V',.095),('N',.20),('W',.31),('L',.70),('A',.80),('TR',.905)): s.place('prism',p,'white' if x<.5 else 'black',x*W,.745*H,290*q)
    for p,x in(('Q',.13),('K',.26),('S',.385),('Z',.615),('M',.74),('D',.875)): s.place('prism',p,'white' if x<.5 else 'black',x*W,.885*H,355*q)
    s.save(n)
def stores(): store(1920,1080,'store_picture_1920x1080'); store(1200,630,'share_picture_1200x630')
def icon():
    N=1024; s=S(N,N,.5,.5,.5,300,.9,.5); y,x=s.y,s.x
    s.light(1.0) if False else None
    u=np.clip(((x-512)+(y-300)*.0)/900+.5,0,.999); m=ss(300,420,y)*np.clip(1-np.abs(x-512)/(150+(y-300)*.95),0,1); s.add(rb(((x-512)/(150+np.maximum(y-300,0)*.95))/2+.5),np.clip(m*6,0,1)*.92)
    s.add(np.array([200,250,225.]),np.exp(-((x-512)**2+(y-330)**2)/(2*330**2))*.35); s.pil(); s.cx,s.py,s.pr=512,330,300; s.prism()
    s.place('prism','N','white',512,985,800,refl=0); im=s.p.convert('RGB'); im.save(O+'app_icon_1024.png'); im.resize((512,512),Image.LANCZOS).save(O+'app_icon_512.png'); im.resize((192,192),Image.LANCZOS).save(O+'app_icon_192.png'); im.resize((64,64),Image.LANCZOS).save(O+'app_icon_64.png'); print('icon')
CARDS=dict(classic=dict(b=(8,1.5),p=[('R','white',.13,.70,.36),('N','white',.30,.72,.38),('K','white',.42,.88,.52),('K','black',.62,.88,.52),('Q','black',.76,.72,.40),('B','black',.90,.70,.36)]),
 mini=dict(b=(6,.9),p=[('P','white',.34,.72,.34),('R','white',.42,.88,.44),('K','black',.62,.86,.48)]),
 knights=dict(b=(5,1.2),p=[('N','white',.33,.88,.62),('N','black',.69,.88,.62)]),
 menagerie=dict(b=(8,1.5),p=[('W','white',.16,.70,.40),('T','black',.86,.70,.40),('D','white',.33,.88,.52),('S','white',.53,.80,.40),('M','black',.72,.88,.52)]),
 **{'grand-menagerie':dict(b=(12,1.9),p=[('V','white',.10,.66,.30),('A','white',.24,.66,.30),('L','black',.40,.65,.28),('G','black',.55,.65,.28),('E','black',.70,.66,.30),('X','black',.88,.66,.30),('W','white',.14,.80,.38),('Z','white',.86,.80,.38),('J','white',.36,.90,.52),('D','black',.70,.90,.50)]),
 'house-of-mirrors':dict(b=(8,1.5),p=[('Y','white',.18,.74,.40),('Y','white',.84,.74,.40),('Q','white',.38,.88,.54),('Q','black',.62,.88,.54)]),
 'lone-king':dict(b=(8,1.5),p=[(p,'black',.08+.12*i,.68,.30) for i,p in enumerate('PPPPPPPP')]+[('K','white',.5,.90,.58)])})
def cards():
    for i,(n,c) in enumerate(CARDS.items()):
        W,H=960,720; s=S(W,H,.50,.5,.24,88,.92,1.15); s.im=pastel(W,H,1.15) if i%2==0 else s.im; s.light(); s.board(c['b'][0],c['b'][0],c['b'][1]); s.pil().prism()
        for p,k,x,y,z in c['p']: s.place('prism',p,k,x*W,y*H,z*H*(.6 if p=='J' else 1)*(1.35 if p=='J' else 1))
        s.save('card_'+n)
def results():
    for k in('win','loss','draw','pause'): result(k,1080,2160,'tall'); result(k,1920,1080,'wide')
DEEP=np.array([(214,28,52),(242,104,20),(244,196,24),(34,178,92),(20,142,226),(58,72,214),(140,44,196)],float)
def facets(W,H,n,seed,lo,hi,tint):
    """big hard planes, like the walls of a cut stone cave"""
    from scipy.spatial import cKDTree
    r=np.random.default_rng(seed); k=4; h,w=H//k+1,W//k+1; p=np.stack([r.uniform(-.1*h,1.1*h,n),r.uniform(-.1*w,1.1*w,n)],1); y,x=np.mgrid[0:h,0:w]; d,ii=cKDTree(p).query(np.stack([y.ravel(),x.ravel()],1),k=2); cell=ii[:,0].reshape(h,w)
    gr=r.normal(size=(n,2)); v=r.uniform(0,1,n)[cell]*.75+.25*np.clip(.5+((x-p[cell][...,1])*gr[cell][...,0]+(y-p[cell][...,0])*gr[cell][...,1])/(w*.35),0,1); seam=np.clip(1-(d[:,1]-d[:,0]).reshape(h,w)/1.1,0,1)
    im=(lo+(hi-lo)*v)[...,None]*np.array(tint)+seam[...,None]*np.array([10,22,20.]); return np.asarray(Image.fromarray(im.clip(0,255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(np.float32)
def hard(W,H,tall,name,pcs,title=None):
    s=S(W,H,.56 if tall else .50,.5,.345 if tall else .315,170 if tall else 118,.85 if tall else .885,.8)
    x,y=s.x,s.y; cx,py,pr=s.cx,s.py,s.pr
    s.im=facets(W,H,15 if tall else 20,9,8,46,(.40,1.0,.80)); vg=1-.72*ss(.25,1.15,np.hypot((x-cx)/(W*.62),(y-py)/(H*.60))); s.im*=vg[...,None]
    # stone floor in perspective
    hor,near=s.hor,s.near; yy=np.clip((y-hor)/(near-hor),0,1); sc=.18+.82*yy; z0=1/.18; v=(z0-1/sc)/(z0-1); wide=2.7 if tall else 1.75; farw=wide*W*.5; u=(x-cx)/(farw*sc); cols,rows=(8 if tall else 16),8
    on=(y>=hor)*(y<=near)*(1-ss(1-.0035/np.maximum(sc,.2),1,np.abs(u))); cu=(u+1)/2*cols; cv=v*rows; iu,iv=np.floor(cu),np.floor(cv); chk=(iu+iv)%2; r=np.random.default_rng(3).uniform(-1,1,(rows+2,cols+2)); jit=r[iv.astype(int).clip(0,rows),iu.astype(int).clip(0,cols)]
    fu,fv=cu-iu,cv-iv; bev=np.where(fu+fv<1,1.0,-1.0)*.5
    base=np.where(chk[...,None]<1,np.array([92,108,116.]),np.array([17,24,28.]))*(1+.13*jit+.06*bev)[...,None]*(.62+.55*yy)[...,None]; s.add(base,on)
    dv=np.gradient(cv,axis=0)+1e-6; gu=np.abs(cu-np.round(cu))*farw*sc*2/cols; gv=np.abs(cv-np.round(cv))/np.abs(dv); lw=.7*sc+.5; ln=on*np.maximum(1-ss(lw,lw+1.2,gu),1-ss(lw,lw+1.2,gv)); s.add(np.array([150,170,178.]),ln*.38)
    # spectrum: seven tight beams from the prism to the front of the board
    ex,ey=cx,py+pr*.52; spread=W*(.40 if tall else .33); tgt=near
    for i in range(7):
        k_=(i-3)/3; tx=cx+k_*spread; w0=pr*.020; w1=W*(.0135 if tall else .0085)
        q=(y-ey)/(tgt-ey); xb=ex+k_*pr*.34+(tx-ex-k_*pr*.34)*q; wd=w0+(w1-w0)*np.clip(q,0,1); dist=np.abs(x-xb)/np.sqrt(1+((tx-ex)/(tgt-ey))**2)
        inb=(y>ey)*(y<near); core=(1-ss(wd-1,wd+1,dist))*inb; halo=np.exp(-(dist/(wd*3.0))**2)*inb*.26; f=np.where(y<hor,.92,.80)
        s.im+=DEEP[i]*(halo*f)[...,None]*.75; s.add(DEEP[i]*1.02,core*f); s.add(np.array([255,255,255.]),(1-ss(0,wd*.30,dist))*inb*.42*f)
    # one hard white beam straight down into the crystal's point
    dist=np.abs(x-cx); m=(y<py-pr*.80); w=pr*.030; s.im+=np.array([170,215,215.])*(np.exp(-(dist/(w*3.4))**2)*m*.36)[...,None]; s.add(np.array([250,253,255.]),(1-ss(w-1,w+1,dist))*m*.97)
    th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-cx)/farw)<=1); s.add(np.array([60,74,82.]),ed*1.); s.add(np.array([150,168,178.]),(np.abs(y-near)<1.6)*(np.abs((x-cx)/farw)<=1)*.8)
    s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80)
    s.pil()
    # the prism: the same cut crystal shape as before, now in dark glass with steel edges
    k=3; n=int(pr*2.8); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); M=n*k/2; P=lambda a,b:(M+a*pr*k,M+b*pr*k)
    T,A_,B_,C1,C2,Bt=P(0,-1.06),P(-.86,.30),P(.86,.30),P(-.32,.47),P(.32,.47),P(0,1.02)
    for q,c in (([T,A_,C1],(120,142,152,250)),([T,C1,C2],(38,54,62,250)),([T,C2,B_],(12,20,26,250)),([A_,C1,Bt],(40,52,60,250)),([C1,C2,Bt],(16,24,30,250)),([C2,B_,Bt],(8,13,18,250))): d.polygon(q,fill=c)
    d.polygon([T,P(-.50,-.27),P(-.30,-.16)],fill=(206,222,230,190)); d.polygon([P(-.30,-.16),P(-.50,-.27),P(-.70,.05),P(-.27,.25)],fill=(74,94,104,160)); d.polygon([T,P(.12,.10),P(-.10,.47),C1],fill=(58,78,88,150)); d.polygon([P(.30,-.38),P(.62,-.08),P(.44,.14)],fill=(40,58,68,200))
    for i in range(7): k_=(i-3)/3; d.line([P(0,-.80),P(k_*.52,.40-.05*abs(k_)),P(k_*.30,.62)],fill=tuple(int(v) for v in DEEP[i])+(235,),width=int(.030*pr*k),joint='curve')
    d.line([P(0,-1.0),P(0,-.78)],fill=(255,255,255,255),width=int(.05*pr*k))
    for p,wd in(([T,C1,Bt],.022),([T,C2,Bt],.022),([A_,C1,C2,B_],.026),([T,B_,Bt,A_,T],.042)): d.line(p,fill=(206,222,232,255),width=int(wd*pr*k),joint='curve')
    d.line([T,A_],fill=(255,255,255,255),width=int(.052*pr*k)); l=l.resize((n,n),Image.LANCZOS); o=l.getchannel('A').filter(ImageFilter.GaussianBlur(pr*.10)).point(lambda v:int(v*.50)); G=Image.new('RGBA',l.size,(110,170,170,0)); G.putalpha(o); G.alpha_composite(l); s.p.alpha_composite(G,(int(cx-n/2),int(py-n/2)))
    gl=pr*.26; gx,gy=cx,py-pr*1.02; g=Image.new('RGBA',s.p.size,(0,0,0,0)); dd=ImageDraw.Draw(g); dd.polygon([(gx,gy-gl),(gx+gl*.07,gy-gl*.07),(gx+gl,gy),(gx+gl*.07,gy+gl*.07),(gx,gy+gl),(gx-gl*.07,gy+gl*.07),(gx-gl,gy),(gx-gl*.07,gy-gl*.07)],fill=(255,255,255,255)); s.p.alpha_composite(g)
    for p,c,X,Y,z in pcs: s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    return s
TALL=[('V','black',.155,.632,215),('B','black',.325,.628,200),('Q','black',.5,.624,205),('L','black',.675,.628,215),('T','black',.845,.632,205),('N','white',.155,.738,300),('K','white',.325,.728,300),('W','white',.675,.728,315),('R','white',.845,.738,285),('D','white',.5,.838,440)]
WIDE=[('V','black',.345,.605,150),('B','black',.455,.60,140),('L','black',.545,.60,150),('T','black',.655,.605,145),('R','white',.185,.735,235),('N','white',.285,.735,255),('Q','white',.42,.73,255),('W','white',.58,.73,265),('A','white',.705,.735,250),('TR','white',.80,.735,235),('D','white',.352,.87,330),('K','white',.50,.87,340),('M','white',.645,.87,320)]
def hard_icon():
    """app icon and logo mark: steel knight in front of the crystal, deep beams behind"""
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(y-420)/640)))[...,None]
    for i in range(7):
        k_=(i-3)/3; a=math.radians(90-k_*52); ux,uy=math.cos(a),math.sin(a); X,Y=x-512,y-430; t=X*ux+Y*uy; dist=np.abs(X*uy-Y*ux); w=10+t*.052; m=(t>0); s.im+=DEEP[i]*(np.exp(-(dist/(w*2.2))**2)*m*.22)[...,None]; s.add(DEEP[i]*1.03,(1-ss(w-1.5,w+1.5,dist))*m*.96); s.add(np.array([255,255,255.]),(1-ss(0,w*.35,dist))*m*.30)
    s.pil(); k=3; n=N; l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); pr=400; P=lambda a,b:((512+a*pr)*k,(410+b*pr)*k)
    T,A_,B_,C1,C2,Bt=P(0,-.98),P(-.92,.22),P(.92,.22),P(-.34,.40),P(.34,.40),P(0,.95)
    for q,c in (([T,A_,C1],(120,142,152,255)),([T,C1,C2],(38,54,62,255)),([T,C2,B_],(12,20,26,255)),([A_,C1,Bt],(40,52,60,255)),([C1,C2,Bt],(16,24,30,255)),([C2,B_,Bt],(8,13,18,255))): d.polygon(q,fill=c)
    for p,wd in(([T,C1,Bt],9),([T,C2,Bt],9),([A_,C1,C2,B_],9),([T,B_,Bt,A_,T],18)): d.line(p,fill=(206,222,232,255),width=wd*k,joint='curve')
    s.p.alpha_composite(l.resize((n,n),Image.LANCZOS)); q=piece('stone','N','white'); q=q.crop(q.getchannel('A').getbbox()); H=800; q=q.resize((round(q.width*H/q.height),H),Image.LANCZOS); o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(512-q.width/2-6),190)); e=Image.new('RGBA',(N,N),(4,8,10,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o)
    im=s.p.convert('RGB'); 
    for z in(1024,512,192,64): im.resize((z,z),Image.LANCZOS).save(O+f'app_icon_dark_{z}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save('/mnt/project-files/ludo-prism-chess/title/logo-mark-dark.png'); print('icon'); return im
def dark_tall(): return hard(1080,2160,True,'loading_dark_tall',TALL).save('loading_dark_tall')
def dark_wide(): return hard(1920,1080,False,'loading_dark_wide',WIDE).save('loading_dark_wide')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
