# ui2.py : interface version 2. Slim dark frosted glass, thin steel edge, a faint pastel tint. Silver icons. No credits.
import math,os,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageFont
from scipy import ndimage as nd
from v4 import haze,cloud,R
O=R+'buttons-v2/'; os.makedirs(O+'icons',exist_ok=True)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def rr(w,h,x0,y0,x1,y1,r):
    y,x=np.mgrid[0:h,0:w]+.5; cx,cy=(x0+x1)/2,(y0+y1)/2; r=min(r,(x1-x0)/2,(y1-y0)/2); qx=np.abs(x-cx)-(x1-x0)/2+r; qy=np.abs(y-cy)-(y1-y0)/2+r; return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def glass(w,h,r,state='normal',tint=.20,seed=3,k=3,light=False,shadow=True):
    """dark frosted panel, w x h in CSS px, drawn at k times. 6 px clear margin for the shadow and focus ring"""
    m=6*k; W,H=w*k+2*m,h*k+2*m; dn=k if state=='pressed' else 0; d=rr(W,H,m,m+dn,W-m,H-m+dn,r*k); y,x=np.mgrid[0:H,0:W]; u=(x-m)/(w*k); v=np.clip((y-m-dn)/(h*k),0,1)
    n=cloud(H,W,max(W,H)*.22,seed); hz=haze(u+.07*n,np.full((H,W),.10)); g=nd.gaussian_filter(np.random.default_rng(seed).normal(size=(H,W)),.7); g/=g.std()
    base=np.array([244,243,240.]) if light else np.array([24,26,34.]); edge=np.exp(-(np.maximum(-d,0)/(h*k*.30))**1.3); amt=tint*(.40+1.0*edge)*(1.5 if state=='focus' else 1)
    c=base*(1-amt[...,None])+hz*(amt*(.95 if light else .62))[...,None]; c=c+((1-v)**2*(12 if not light else 6))[...,None]+g[...,None]*1.1
    if state=='pressed': c=c*.80
    bd=np.array([216,222,232.])*(1.05-.35*v)[...,None]; bw=1.0*k; ring=(np.clip(.5-d,0,1)-np.clip(.5-d-bw,0,1))[...,None]*(.80 if state!='disabled' else .45); c=c*(1-ring)+bd*ring; a=np.clip(.5-d,0,1)*(.95 if state!='disabled' else .55); 
    if state=='disabled': c=c.mean(2,keepdims=True)*.7+c*.3
    im=Image.fromarray(np.dstack([c.clip(0,255),a*255]).astype('uint8')); o=Image.new('RGBA',(W,H),(0,0,0,0))
    if shadow and state in('normal','focus'): s=np.exp(-(np.maximum(rr(W,H,m,m+2*k,W-m,H-m+2*k,r*k),0)/(3.4*k))**2)*.24; o=Image.fromarray(np.dstack([np.full((H,W,3),8.),s*255]).astype('uint8'))
    if state=='focus': f=rr(W,H,m-3*k,m-3*k,W-m+3*k,H-m+3*k,(r+3)*k); q=np.clip(.5-f,0,1)-np.clip(.5-f-1.6*k,0,1); o.alpha_composite(Image.fromarray(np.dstack([haze(u,np.full((H,W),.15)),q*255]).clip(0,255).astype('uint8')))
    o.alpha_composite(im); return o
# ---------- icons on a 24 grid: ('l',pts) line, ('c',pts) closed line, ('f',pts) filled, ('o',cx,cy,r) circle, ('d',cx,cy,r) dot
def arc(cx,cy,r,a0,a1,n=30,ry=None): return [(cx+r*math.cos(math.radians(a)),cy+(ry or r)*math.sin(math.radians(a))) for a in np.linspace(a0,a1,n)]
def bz(p0,p1,p2,n=14): return [tuple((1-t)**2*np.array(p0)+2*t*(1-t)*np.array(p1)+t*t*np.array(p2)) for t in np.linspace(0,1,n)]
IC={
'home':[('c',[(4.5,20.5),(4.5,8),(4.5,4),(7.6,4),(7.6,6.4),(10.4,6.4),(10.4,4),(13.6,4),(13.6,6.4),(16.4,6.4),(16.4,4),(19.5,4),(19.5,20.5)]),('l',[(4.5,10),(19.5,10)]),('l',[(9.4,20.5),(9.4,16.6)]+arc(12,16.6,2.6,180,360)+[(14.6,20.5)])],   # a rook that is a house
'play-online':[('f',[(3.4,3.2),(6.9,4.0),(16.7,13.8),(14.6,15.9),(4.2,6.9)]),('f',[(20.6,3.2),(17.1,4.0),(7.3,13.8),(9.4,15.9),(19.8,6.9)]),('l',[(12.6,18.6),(18.9,12.3)]),('l',[(5.1,12.3),(11.4,18.6)]),('l',[(16.2,15.8),(19.4,19)]),('l',[(7.8,15.8),(4.6,19)]),('d',19.9,19.5,1.5),('d',4.1,19.5,1.5)],
'create':[('l',[(13.2,10.8),(5,19)]),('c',[(9.6,6.2),(13,2.9),(17.2,3.9),(20.6,7.3),(21.2,11.3),(18.4,13.8),(16.8,11.4),(12.4,7.4)]),('d',4.9,19.2,1.5)],
'discover':[('o',12,12,9),('c',[(15.9,8.1),(13.7,13.7),(8.1,15.9),(10.3,10.3)]),('d',12,12,1.0)],
'more':[('l',[(4,7),(20,7)]),('l',[(4,12),(20,12)]),('l',[(4,17),(20,17)])],
'bell':[('c',bz((5,17),(7,14.6),(7,10))+arc(12,9.4,5,180,360)+bz((17,10),(17,14.6),(19,17))),('l',arc(12,18.2,2.4,20,160)),('l',[(12,4.2),(12,2.8)])],
'play':[('c',[(7.4,4.4),(19.4,12),(7.4,19.6)])],
'undo':[('l',[(8.4,4.6),(4.2,8.8),(8.4,13)]),('l',[(4.6,8.8),(14,8.8)]+arc(14,14,5.2,-90,90)+[(9,19.2)])],
'flip-board':[('l',[(7.5,20),(7.5,4.6)]),('l',[(3.8,8.2),(7.5,4.4),(11.2,8.2)]),('l',[(16.5,4),(16.5,19.4)]),('l',[(12.8,15.8),(16.5,19.6),(20.2,15.8)])],
'hint':[('l',[(9.6,17.2)]+bz((9.4,16.2),(9.2,14.6),(7.4,13))+arc(12,9.2,6,140,400)+bz((16.6,13),(14.8,14.6),(14.6,16.2))+[(14.4,17.2)]),('l',[(9.6,17.2),(14.4,17.2)]),('l',[(10.4,20.4),(13.6,20.4)])],
'resign':[('l',[(5.4,21),(5.4,3.6)]),('l',[(5.4,4.4)]+bz((5.4,4.4),(9,2.6),(12,4.6))+bz((12,4.6),(15.4,6.8),(19.4,4.8))+[(19.4,13.6)]+bz((19.4,13.6),(15.4,15.6),(12,13.4))+bz((12,13.4),(9,11.4),(5.4,13.2)))],
'sound-on':[('c',[(3.6,9.4),(7.4,9.4),(12,5),(12,19),(7.4,14.6),(3.6,14.6)]),('l',arc(12.4,12,4,-42,42)),('l',arc(12.4,12,7.8,-42,42))],
'settings':[('o',12,12,3),('c',sum([[(12+rr_*math.cos(math.radians(a+o)),12+rr_*math.sin(math.radians(a+o))) for o,rr_ in((-16,6.9),(-10,9.4),(10,9.4),(16,6.9))] for a in range(0,360,45)],[]))],
'share':[('o',6,12,2.6),('o',17.6,5.6,2.6),('o',17.6,18.4,2.6),('l',[(8.3,10.7),(15.3,6.9)]),('l',[(8.3,13.3),(15.3,17.1)])],
'heart':[('c',bz((12,20.2),(3,14.2),(3.2,8.8))+arc(7.6,8.6,4.4,180,318)+arc(16.4,8.6,4.4,222,360)+bz((20.8,8.8),(21,14.2),(12,20.2)))],
'comments':[('c',[(4,6.2)]+arc(6.2,6.2,2.2,180,270)+arc(17.8,6.2,2.2,270,360)+arc(17.8,14,2.2,0,90)+[(11.4,16.2),(7,20.2),(7,16.2)]+arc(6.2,14,2.2,90,180))],
}
def icon(n,px=24,k=4,col='silver',w=1.75):
    S=px*k*4; m=Image.new('L',(S,S),0); d=ImageDraw.Draw(m); f=S/24; lw=w*f
    def ln(p):
        p=[(a*f,b*f) for a,b in p]
        for a,b in zip(p,p[1:]): d.line([a,b],fill=255,width=max(1,round(lw)))
        for a,b in p: d.ellipse((a-lw/2+.5,b-lw/2+.5,a+lw/2-.5,b+lw/2-.5),fill=255)
    for t in IC[n]:
        if t[0]=='l': ln(t[1])
        elif t[0]=='c': ln(list(t[1])+[t[1][0]])
        elif t[0]=='f': d.polygon([(a*f,b*f) for a,b in t[1]],fill=255)
        elif t[0]=='o': ln(arc(t[1],t[2],t[3],0,360,60))
        elif t[0]=='d': a,b,r=[q*f for q in t[1:]]; d.ellipse((a-r,b-r,a+r,b+r),fill=255)
    a=np.asarray(m.resize((px*k,px*k),Image.LANCZOS)).astype(float); y=np.mgrid[0:px*k,0:px*k][0]/(px*k)
    c=np.array([246,249,255.])*(1.02-.24*ss(.15,.95,y))[...,None] if col=='silver' else np.array([34,37,48.])*np.ones((px*k,px*k,1)); return Image.fromarray(np.dstack([c.clip(0,255),a]).astype('uint8'))
def svg(n,w=1.75):
    o=[]; P=lambda p:' '.join(f'{a:.2f} {b:.2f}' for a,b in p)
    for t in IC[n]:
        if t[0]=='l': o.append(f'<path d="M{P(t[1])}"/>')
        elif t[0]=='c': o.append(f'<path d="M{P(t[1])}Z"/>')
        elif t[0]=='f': o.append(f'<path d="M{P(t[1])}Z" fill="currentColor" stroke="none"/>')
        elif t[0]=='o': o.append(f'<circle cx="{t[1]}" cy="{t[2]}" r="{t[3]}"/>')
        elif t[0]=='d': o.append(f'<circle cx="{t[1]}" cy="{t[2]}" r="{t[3]}" fill="currentColor" stroke="none"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">'+''.join(o)+'</svg>'
def export():
    import icons2; os.makedirs(O+'icons/svg',exist_ok=True); os.makedirs(O+'icons/png',exist_ok=True)
    for n in IC: open(O+f'icons/svg/{n}.svg','w').write(svg(n))
    for n in IC: icon(n,24,8).save(O+f'icons/png/{n}_silver.png'); icon(n,24,8,'dark').save(O+f'icons/png/{n}_dark.png')

IN='/usr/share/fonts/opentype/inter/Inter-%s.otf'
def F(n,s): 
    if n=='C': f=ImageFont.truetype('/home/user/pc/font/Cinzel.ttf',s); f.set_variation_by_axes([700]); return f
    return ImageFont.truetype(IN%n,s)
def text(im,xy,t,f,col,anchor='la',track=0):
    d=ImageDraw.Draw(im); 
    if not track: d.text(xy,t,font=f,fill=col,anchor=anchor); return
    w=sum(f.getlength(c)+track for c in t)-track; x=xy[0]-(w/2 if anchor[0]=='m' else 0)
    for c in t: d.text((x,xy[1]),c,font=f,fill=col,anchor='l'+anchor[1]); x+=f.getlength(c)+track
def put(im,g,x,y,k): im.alpha_composite(g,(int(x*k-6*k),int(y*k-6*k)))
def btn(im,x,y,w,h,k,label,ic=None,state='normal',size=14,light=False,cap=False,tint=.20):
    put(im,glass(w,h,3,state,tint,int(x+y)%17,k,light),x,y,k); al=255 if state!='disabled' else 120; col=(245,247,252,al) if not light else (34,37,48,al); f=F('C' if cap else 'SemiBold',int(size*k)); tw=f.getlength(label)+(len(label)-1)*(size*.16*k if cap else 0); iw=(size+4)*k if ic else 0; gap=7*k if ic and label else 0; x0=(x+w/2)*k-(tw+iw+gap)/2; cy=(y+h/2)*k+(k if state=='pressed' else 0)
    if ic: q=icon(ic,size+4,k,'silver' if not light else 'dark'); q.putalpha(q.getchannel('A').point(lambda v:v*al//255)); im.alpha_composite(q,(int(x0),int(cy-iw/2)))
    if label: text(im,(x0+iw+gap,cy),label,f,col,'lm',size*.16*k if cap else 0)
def card(w,h,k,pcs,seed=1,r=2):   # menu picture: marble pieces on dark stone with a little frosted light
    from v2 import facets
    from scene import piece
    W,H=w*k,h*k; y,x=np.mgrid[0:H,0:W].astype(float); im=facets(W,H,7,seed,10,44,(.52,.86,.80)); n=cloud(H,W,W*.22,seed); u=x/W; a=np.exp(-((x-W*.5)/(W*.42))**2)*np.exp(-np.maximum(y/H-.15,0)*1.1)*.62; hz=haze(np.clip((u-.12)/.76+.06*n,0,1),np.full((H,W),.36)); im=im*(1-a[...,None]*.8)+hz*a[...,None]*.86
    fl=ss(.76,.79,y/H); chk=((np.floor((x-W/2)/(1+ (y/H-.76)*5)/(W*.055))).astype(int)%2); im=im*(1-fl[...,None]*.55)+np.where(chk[...,None]<1,np.array([84,94,104.]),np.array([20,25,31.]))*(fl*.55)[...,None]
    o=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA')
    for s_,p,c,cx,by,z in pcs:
        q=piece(s_,p,c); q=q.crop(q.getchannel('A').getbbox()); kk=z*H/ q.height; q=q.resize((round(q.width*kk),round(q.height*kk)),Image.LANCZOS); sh=Image.new('L',o.size,0); ImageDraw.Draw(sh).ellipse((cx*W-q.width*.5,by*H-H*.035,cx*W+q.width*.5,by*H+H*.03),fill=130); o.alpha_composite(Image.merge('RGBA',(Image.new('L',o.size,4),)*3+(sh.filter(ImageFilter.GaussianBlur(H*.02)),)))
        if c=='black': b=Image.new('RGBA',q.size,(190,200,214,255)); b.putalpha(q.getchannel('A').filter(ImageFilter.MaxFilter(5))); o.alpha_composite(b,(int(cx*W-q.width/2),int(by*H-q.height)))
        o.alpha_composite(q,(int(cx*W-q.width/2),int(by*H-q.height)))
    m=Image.new('L',o.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,W-1,H-1),r*k,fill=255); o.putalpha(m); ImageDraw.Draw(o).rounded_rectangle((0,0,W-1,H-1),r*k,outline=(206,214,226,150),width=k); return o
def home(k=3):
    W,H=390,844; y,x=np.mgrid[0:H*k,0:W*k].astype(float); u,v=x/(W*k),y/(H*k); bg=np.array([249,247,243.])*np.ones((H*k,W*k,1))
    from v4 import ok
    for (cx,cy),(rx,ry),c,a in(((.12,.08),(.45,.35),ok(.85,.12,25),.55),((.88,.12),(.40,.35),ok(.88,.13,70),.5),((.92,.55),(.5,.4),ok(.86,.13,150),.45),((.5,.95),(.55,.45),ok(.82,.14,265),.55),((.08,.78),(.45,.4),ok(.84,.14,320),.5)):
        q=np.exp(-(((u-cx)/rx)**2+((v-cy)/ry)**2)*1.7)*a; bg=bg*(1-q[...,None])+c*q[...,None]
    im=Image.fromarray(bg.astype('uint8')).convert('RGBA'); d=ImageDraw.Draw(im); INK=(38,38,50,255); MUT=(88,88,104,255)
    text(im,(20*k,14*k),'9:41',F('SemiBold',14*k),INK); bar=Image.new('RGBA',(W*k,56*k),(250,248,245,170)); im.alpha_composite(bar,(0,40*k)); d=ImageDraw.Draw(im); d.line((0,96*k,W*k,96*k),fill=(38,38,50,28),width=k)
    lg=Image.open(R+'title/logo-mark-carved.png').resize((36*k,36*k),Image.LANCZOS); im.alpha_composite(lg,(14*k,50*k)); text(im,(60*k,68*k),'PRISM CHESS',F('C',15*k),INK,'lm',1.4*k); im.alpha_composite(icon('bell',22,k,'dark'),(312*k,57*k)); d.ellipse((350*k,55*k,376*k,81*k),fill=(38,40,52,255)); text(im,(363*k,68*k),'D',F('SemiBold',12*k),(245,247,252,255),'mm')
    text(im,(16*k,112*k),'FEATURED VARIANT',F('C',11*k),MUT,'la',1.5*k); cd=Image.new('RGBA',(362*k,250*k),(0,0,0,0)); ImageDraw.Draw(cd).rounded_rectangle((0,0,362*k-1,250*k-1),3*k,fill=(253,252,250,225),outline=(38,38,50,34),width=k); im.alpha_composite(cd,(14*k,132*k))
    s='statue'; im.alpha_composite(card(338,132,k,[(s,'A','white',.20,.90,.66),(s,'W','white',.38,.92,.74),(s,'D','white',.63,.95,.80),(s,'K','white',.86,.90,.66)],5),(26*k,144*k))
    text(im,(28*k,287*k),'MENAGERIE',F('C',16*k),INK,'la',1.0*k); text(im,(28*k,311*k),'Dragons, archers and wizards on a normal board.',F('Regular',12*k),MUT); btn(im,26,334,200,38,k,'View',None); btn(im,234,334,130,38,k,'Play','play',light=True,tint=.10)
    text(im,(16*k,400*k),'SIGNATURE GAMES',F('C',11*k),MUT,'la',1.5*k); text(im,(374*k,400*k),'All',F('SemiBold',12*k),INK,'ra')
    for i,(nm,tx,pc) in enumerate((('CLASSIC','The game you know.',[(s,'N','white',.26,.90,.66),(s,'Q','white',.52,.93,.82),(s,'R','white',.77,.90,.60)]),('MINI','Six by six, fast.',[(s,'R','white',.27,.90,.60),(s,'K','white',.52,.93,.82),(s,'N','white',.77,.90,.62)]),('CASTLE SIEGE','Ten by ten.',[(s,'TR','white',.32,.92,.74),(s,'M','white',.72,.92,.74)]))):
        X=14+i*168; c2=Image.new('RGBA',(158*k,178*k),(0,0,0,0)); ImageDraw.Draw(c2).rounded_rectangle((0,0,158*k-1,178*k-1),3*k,fill=(253,252,250,225),outline=(38,38,50,34),width=k); c2.alpha_composite(card(142,104,k,pc,11+i*4),(8*k,8*k)); text(c2,(10*k,122*k),nm,F('C',13*k),INK,'la',.6*k); text(c2,(10*k,144*k),tx,F('Regular',11*k),MUT); 
        if X<W: im.alpha_composite(c2.crop((0,0,min(158,W-X)*k,178*k)),(X*k,420*k))
    btn(im,14,722,362,50,k,'PLAY','play',size=16,cap=True,tint=.34)
    nb=Image.new('RGBA',(W*k,64*k),(250,248,245,225)); im.alpha_composite(nb,(0,780*k)); d=ImageDraw.Draw(im); d.line((0,780*k,W*k,780*k),fill=(38,38,50,30),width=k)
    for i,(n,t) in enumerate((('home','Home'),('play-online','Play'),('create','Create'),('discover','Discover'),('more','More'))):
        cx=(i+.5)*W/5; q=icon(n,22,k,'dark'); 
        if i: q.putalpha(q.getchannel('A').point(lambda v:int(v*.62)))
        im.alpha_composite(q,(int((cx-11)*k),788*k)); text(im,(cx*k,820*k),t,F('SemiBold',10*k),INK if i==0 else MUT,'mm')
    text(im,(16*k,622*k),'GAME CONTROLS',F('C',11*k),MUT,'la',1.5*k); p=glass(362,70,3,'normal',.16,4,k); put(im,p,14,640,k)
    for i,(n,t) in enumerate((('undo','Undo'),('hint','Hint'),('flip-board','Flip'),('sound-on','Sound'),('resign','Resign'))): cx=14+(i+.5)*362/5; im.alpha_composite(icon(n,24,k),(int((cx-12)*k),650*k)); text(im,(cx*k,691*k),t,F('Medium',10.5*k),(214,219,230,255),'mm')
    return im
def sample():
    k=3; A=home(k); w=640; o=Image.new('RGBA',((390+30)*k+w*2,844*k),(255,255,255,255)); m=Image.new('L',A.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,A.width-1,A.height-1),34*k,fill=255); o.paste(A,(0,0),m); ImageDraw.Draw(o).rounded_rectangle((0,0,A.width-1,A.height-1),34*k,outline=(40,42,52,255),width=2*k)
    X=410; d=ImageDraw.Draw(o); INK=(38,38,50,255); d.rounded_rectangle((X*k,0,X*k+w*2,418*k),6*k,fill=(17,24,26,255)); d.rounded_rectangle((X*k,426*k,X*k+w*2,844*k),6*k,fill=(246,244,240,255))
    for j,(y0,lt) in enumerate(((0,0),(426,1))):
        ic='dark' if lt else 'silver'; c=INK if lt else (240,243,250,255); mu=(96,96,110,255) if lt else (170,178,190,255)
        for i,n in enumerate(IC): o.alpha_composite(icon(n,34,k,ic),(int((X+24+(i%8)*48)*k),int((y0+22+(i//8)*50)*k)))
        text(o,((X+24)*k,(y0+130)*k),'At real size',F('Medium',11*k),mu)
        for i,n in enumerate(IC): o.alpha_composite(icon(n,24,k,ic),(int((X+22+i*24.4)*k),int((y0+148)*k)))
        for i,(st,t) in enumerate((('normal','Normal'),('pressed','Pressed'),('focus','Selected'),('disabled','Off'))): x_=X+24+(i%2)*192; y_=y0+196+(i//2)*62; btn(o,x_,y_,180,44,k,t,'play' if i<2 else None,st,15)
        for i,n in enumerate(('undo','hint','sound-on','settings')): btn(o,X+24+i*62,y0+330,48,48,k,'',n,size=20)
        btn(o,X+276,y0+334,128,40,k,'New game',None,light=bool(1),size=13,tint=.10)
    o=o.convert('RGB'); o=o.resize((o.width//2,o.height//2),Image.LANCZOS); o.save(R+'buttons-v2/sample-menu-and-buttons.png',optimize=True); o.save('/home/user/pc/t.png'); print(o.size)
if __name__=='__main__':
    sys.modules['ui2']=sys.modules['__main__']
    export() if len(sys.argv)<2 else [globals()[n]() for n in sys.argv[1:]]
