# dark.py : interface version 2, dark theme (Devan's pick, Dec 24). Dark stone page, frosted glass panels, colour only as a highlight. No credits.
import os,sys,json,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
import ui2,icons2
from ui2 import ss,rr,haze,cloud,icon,text,F,card,R,IC,put
D=R+'buttons-v2/dark/'; os.makedirs(D,exist_ok=True); K=4
INK=(240,243,250,255); MUT=(160,170,182,255); DIM=(118,128,140,255); CORAL=(255,158,146,255); DARK=(22,25,33,255)
def face(w,h,kind='second',state='normal',k=3,r=3,seed=3,line=False):
    """w x h CSS px, drawn k times larger, 6 px clear margin all round for shadow and ring"""
    m=6*k; W,H=int(w*k+2*m),int(h*k+2*m); dn=k if state=='pressed' else 0; d=rr(W,H,m,m+dn,W-m,H-m+dn,r*k); y,x=np.mgrid[0:H,0:W]; u=(x-m)/(w*k); v=np.clip((y-m-dn)/(h*k),0,1); a_=np.clip(.5-d,0,1)
    n=cloud(H,W,max(W,H)*.22,seed); hz=haze(u+.06*n,np.full((H,W),.12)); g=nd.gaussian_filter(np.random.default_rng(seed).normal(size=(H,W)),.7); g/=g.std(); e=np.maximum(-d,0); edge=np.exp(-(e/(min(h,48)*k*.26))**1.2); one=np.ones((H,W,1)); P=state=='pressed'
    if kind=='main':      # the strongest one: pale frosted glass, dark letters
        base=np.array([236,240,246.])*(1.03-.13*v)[...,None]; amt=(.09+.36*edge)[...,None]; c=base*(1-amt)+hz*amt; al=1.; bd,ba=np.array([255,255,255.]),.95
        if P: c=(c*.66+hz*.16)*(1-.30*np.exp(-(np.maximum(y-m-dn,0)/(5.*k))**1.2))[...,None]; ba=.35
    elif kind=='second':  # dark glass with a clear steel edge
        base=np.array([34,41,47.])*(1.14-.30*v)[...,None]; amt=(.05+.16*edge)[...,None]; c=base*(1-amt)+hz*amt*.8; al=1.; bd,ba=np.array([176,188,200.]),.78
        if P: amt=(.42+.30*edge)[...,None]; c=(base*.55*(1-amt)+hz*amt*.80)*(1-.45*np.exp(-(np.maximum(y-m-dn,0)/(6.*k))**1.2))[...,None]; bd,ba=np.array([244,248,252.]),1.
    elif kind=='quiet':   # only an edge
        c=np.array([200,212,222.])*one; al=.05; bd,ba=np.array([150,162,174.]),.45
        if P: c=hz*.9; al=.42; ba=.95
    elif kind=='danger':
        base=np.array([44,30,32.])*(1.14-.30*v)[...,None]; q=np.array([255,140,126.]); amt=(.05+.20*edge)[...,None]; c=base*(1-amt)+q*amt; al=1.; bd,ba=q,.72
        if P: amt=(.48+.25*edge)[...,None]; c=(base*.5*(1-amt)+q*amt*.85)*(1-.40*np.exp(-(np.maximum(y-m-dn,0)/(6.*k))**1.2))[...,None]; ba=1.
    elif kind=='panel':   # frosted panel, a hazy light along the top edge
        base=np.array([27,33,38.])*(1.10-.16*v)[...,None]; top=np.exp(-(np.maximum(y-m,0)/(16.*k))**1.1)*np.exp(-((u-.5)/.42)**4); amt=(.035+.17*top+.05*edge)[...,None]; c=base*(1-amt)+hz*amt; al=.96; bd,ba=np.array([150,164,176.]),.42
    elif kind=='well':    # sunk in: text fields, lists, tracks
        c=np.array([13,17,20.])*one+(np.array([10,12,13.])*v[...,None]); c=c*(1-.35*np.exp(-(np.maximum(y-m,0)/(4.*k))**1.2))[...,None]; al=.96; bd,ba=np.array([140,152,164.]),.40
        if state=='focus': bd,ba=np.array([226,232,240.]),.9
    c=c+g[...,None]*.9; bw=k; b=(a_-np.clip(.5-d-bw,0,1))[...,None]*ba
    if state=='disabled': c=np.array([34,39,44.])*one; al=.62; b=b*.35; bd=np.array([140,150,160.])
    if kind=='panel' or line: q=(np.exp(-((u-.5)/.36)**4)*(1-ss(.0,.5,(y-m)/(h*k))))[...,None]; bd=bd*(1-q*.85)+hz*q*.85; b=b*(1+q*1.1)
    c=c*(1-b)+bd*b; A=np.maximum(al*a_,(b[...,0]*a_)); o=Image.new('RGBA',(W,H),(0,0,0,0))
    if kind in('main','second','danger','panel') and state in('normal','focus'): s=np.exp(-(np.maximum(rr(W,H,m,m+2*k,W-m,H-m+2*k,r*k),0)/(3.4*k))**2)*.50; o=Image.fromarray(np.dstack([np.zeros((H,W,3)),s*255]).astype('uint8'))
    if state=='focus' and kind!='well': f=rr(W,H,m-3*k,m-3*k,W-m+3*k,H-m+3*k,(r+3)*k); q=np.clip(.5-f,0,1)-np.clip(.5-f-1.6*k,0,1); o.alpha_composite(Image.fromarray(np.dstack([haze(u,np.full((H,W),.15)),q*255]).clip(0,255).astype('uint8')))
    o.alpha_composite(Image.fromarray(np.dstack([c.clip(0,255),A*255]).astype('uint8'))); return o
def tint(q,col): z=Image.new('RGBA',q.size,col); z.putalpha(q.getchannel('A').point(lambda v:v*col[3]//255)); return z
def btn(im,x,y,w,h,k,label='',ic=None,kind='second',state='normal',size=14,cap=False,isz=None,line=False):
    put(im,face(w,h,kind,state,k,seed=int(x*3+y)%19+1,line=line),x,y,k); col={'main':DARK,'danger':CORAL}.get(kind,INK)
    if state=='pressed' and kind!='main': col=(255,255,255,255)
    if state=='disabled': col=(150,160,170,150)
    f=F('C' if cap else 'SemiBold',int(size*k)); tr=size*.16*k if cap else 0; tw=f.getlength(label)+(len(label)-1)*tr if label else 0; isz=isz or size+4; iw=isz*k if ic else 0; gap=7*k if ic and label else 0; x0=(x+w/2)*k-(tw+iw+gap)/2; cy=(y+h/2)*k+(k if state=='pressed' else 0)
    if ic: im.alpha_composite(tint(icon(ic,isz,k),col),(int(x0),int(cy-iw/2)))
    if label: text(im,(x0+iw+gap,cy),label,f,col,'lm',tr)
def page(W,H,k,seed=9,glow=((.10,.02,.55,.26,.02,.30),(.95,.16,.45,.24,.62,.24),(.02,.62,.40,.22,.40,.16),(1.0,.96,.55,.24,.80,.26)),far=1.):
    """dark stone page with hazy pastel light at the corners. glow: x,y,rx,ry,colour,strength"""
    from v2 import facets
    w,h=int(W*k),int(H*k); s=max(1,k); q=facets(W,H,9 if H>W else 15,seed,12,36,(.62,1.,.90)); q=np.asarray(Image.fromarray(q.clip(0,255).astype('uint8')).resize((w,h),Image.LANCZOS)).astype(float); y,x=np.mgrid[0:h,0:w].astype(float); u,v=x/w,y/h; q=q*.62+np.array([15,20,22.])*.38
    n=cloud(h,w,w*.3,seed); g=np.random.default_rng(1).normal(size=(h,w)); g=nd.gaussian_filter(g,.8); g/=g.std()
    for cx,cy,rx,ry,t,a in glow: e=np.exp(-(((u-cx)/rx)**2+((v-cy)/ry)**2)*1.5)*a*far*(1+.15*n); c=haze(np.clip(t+.30*(u-cx)+.05*n,0,1),np.full((h,w),.16)); q=q*(1-e[...,None]*.7)+c*e[...,None]*.80
    return Image.fromarray((q+g[...,None]*1.0).clip(0,255).astype('uint8')).convert('RGBA')
# ---------- controls
def toggle(on,state='normal',k=K):
    w,h=52,30; o=face(w,h,'second' if on else 'well','normal',k,r=15); m=6*k; W,H=o.size
    if on: y,x=np.mgrid[0:H,0:W]; d=rr(W,H,m,m,W-m,H-m,15*k); hz=haze((x-m)/(w*k),np.full((H,W),.16)); a=np.clip(.5-d-k,0,1)*.92; o.alpha_composite(Image.fromarray(np.dstack([hz,a*255]).clip(0,255).astype('uint8')))
    cx=m+(w-15 if on else 15)*k; cy=m+h/2*k; z=Image.new('RGBA',(W*2,H*2),(0,0,0,0)); dd=ImageDraw.Draw(z); r=11*k
    dd.ellipse([2*(cx-r-k),2*(cy-r-k+k),2*(cx+r+k),2*(cy+r+k+k)],fill=(0,0,0,110)); z=z.filter(ImageFilter.GaussianBlur(2*k)); dd=ImageDraw.Draw(z); dd.ellipse([2*(cx-r),2*(cy-r),2*(cx+r),2*(cy+r)],fill=(246,248,252,255) if on else (150,161,172,255),outline=(12,16,20,255),width=int(1.5*k)); o.alpha_composite(z.resize((W,H),Image.LANCZOS)); return dis(o) if state=='disabled' else o
def dis(o): a=np.asarray(o).astype(float).copy(); a[...,:3]=a[...,:3].mean(2,keepdims=True)*.75; a[...,3]*=.5; return Image.fromarray(a.astype('uint8'))
def tick(on,k=K,rad=False):
    o=face(24,24,'main' if on and not rad else 'well','normal',k,r=12 if rad else 3); 
    if on and rad: z=Image.new('RGBA',(o.width*2,o.height*2),(0,0,0,0)); c=o.width; ImageDraw.Draw(z).ellipse([c-12*k,c-12*k,c+12*k,c+12*k],fill=(242,245,250,255)); o.alpha_composite(z.resize(o.size,Image.LANCZOS))
    elif on: o.alpha_composite(tint(icon('check',20,k,w=2.6) if 0 else icon('check',20,k),DARK),(8*k,8*k))
    return o
def slider(k=K):
    t=face(280,8,'well','normal',k,r=4); f=face(280,8,'main','normal',k,r=4); m=6*k; H,W=f.size[1],f.size[0]; y,x=np.mgrid[0:H,0:W]; a=np.asarray(f).astype(float).copy(); d=rr(W,H,m,m,W-m,H-m,4*k); a[...,:3]=haze((x-m)/(280*k),np.full((H,W),.18)); a[...,3]=np.clip(.5-d,0,1)*255; f=Image.fromarray(a.clip(0,255).astype('uint8')); kn=face(24,24,'main','normal',k,r=12); return t,f,kn
def controls(k=K):
    S={}
    for kind,kn in(('main','main'),('second','second'),('quiet','quiet'),('danger','danger')):
        for sz,(w,h) in(('wide',(320,50)),('small',(150,42)),('icon',(48,48))):
            if kind=='danger' and sz=='wide': continue
            for st in('normal','pressed','focus','disabled'): S[f'button_{sz}_{kn}_{st if st!="focus" else "selected"}']=face(w,h,kind,st,k,seed=5)
    S.update({'toggle_on':toggle(1),'toggle_off':toggle(0),'toggle_on_disabled':toggle(1,'disabled'),'toggle_off_disabled':toggle(0,'disabled'),'checkbox_on':tick(1),'checkbox_off':tick(0),'radio_on':tick(1,rad=True),'radio_off':tick(0,rad=True)}); t,f,kn=slider(); S.update({'slider_track':t,'slider_fill':f,'slider_knob':kn})
    S.update({'text_field_normal':face(320,46,'well','normal',k),'text_field_selected':face(320,46,'well','focus',k),'panel_popup':face(340,300,'panel','normal',k),'panel_card':face(360,180,'panel','normal',k,seed=8),'panel_row':face(360,60,'panel','normal',k,seed=11),'tab_on':face(120,40,'second','focus',k),'tab_off':face(120,40,'quiet','normal',k)}); return S
def export():
    S=controls(); info={}
    for n,q in S.items(): q.save(D+n+'.png',optimize=True); info[n]={'css_size':[q.width//K-12,q.height//K-12],'scale':K,'clear_margin_css':6}
    json.dump(info,open(D+'sizes.json','w'),indent=1); print(len(S),'controls')
    for n,(W,H) in(('page_background_tall',(540,1080)),('page_background_wide',(960,540))): q=page(W,H,2).convert('RGB'); q.save(D+n+'.png',optimize=True); q.save(D+n+'.webp',quality=84,method=6)
# ---------- one sheet with a phone and everything beside it
def frame(A,k): m=Image.new('L',A.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,A.width-1,A.height-1),34*k,fill=255); o=Image.new('RGBA',A.size,(9,12,14,255)); o.paste(A,(0,0),m); ImageDraw.Draw(o).rounded_rectangle((0,0,A.width-1,A.height-1),34*k,outline=(92,102,112,255),width=k); return o
S_='statue'
VAR=[('CLASSIC','The game you know.',[(S_,'N','white',.26,.90,.66),(S_,'Q','white',.52,.93,.82),(S_,'R','white',.77,.90,.60)]),('MINI','Six by six, fast.',[(S_,'R','white',.27,.90,.60),(S_,'K','white',.52,.93,.82),(S_,'N','white',.77,.90,.62)]),('CASTLE SIEGE','Ten by ten.',[(S_,'TR','white',.32,.92,.74),(S_,'M','white',.72,.92,.74)])]
def nav(im,W,H,k,on=0):
    d=ImageDraw.Draw(im); nb=Image.new('RGBA',(W*k,64*k),(13,17,20,238)); im.alpha_composite(nb,(0,(H-64)*k)); d.line((0,(H-64)*k,W*k,(H-64)*k),fill=(120,132,144,120),width=k)
    for i,(n,t) in enumerate((('home','Home'),('play-online','Play'),('create','Create'),('discover','Discover'),('more','More'))): cx=(i+.5)*W/5; c=INK if i==on else DIM; im.alpha_composite(tint(icon(n,22,k),c),(int((cx-11)*k),(H-56)*k)); text(im,(cx*k,(H-24)*k),t,F('SemiBold',10*k),c,'mm')
    c=Image.new('RGBA',(int(W/5*k),2*k)); y,x=np.mgrid[0:c.height,0:c.width]; c=Image.fromarray(np.dstack([haze(x/c.width,np.full(x.shape,.1)),np.full(x.shape,255.)]).clip(0,255).astype('uint8')); im.alpha_composite(c,(int(on*W/5*k),(H-64)*k))
def top(im,W,k):
    d=ImageDraw.Draw(im); text(im,(20*k,14*k),'9:41',F('SemiBold',14*k),INK); im.alpha_composite(Image.new('RGBA',(W*k,54*k),(13,17,20,170)),(0,42*k)); d=ImageDraw.Draw(im); d.line((0,96*k,W*k,96*k),fill=(120,132,144,90),width=k)
    t=Image.open(R+'loading-screen-final/header_logo.png').convert('RGBA'); t=t.resize((196*k,round(t.height*196*k/t.width)),Image.LANCZOS); im.alpha_composite(t,(14*k,69*k-t.height//2)); im.alpha_composite(icon('bell',22,k),(306*k,58*k)); d=ImageDraw.Draw(im); d.ellipse((346*k,55*k,374*k,83*k),fill=(48,56,64,255),outline=(176,188,200,255),width=k); text(im,(360*k,69*k),'D',F('SemiBold',12*k),INK,'mm')
def home(k=3):
    W,H=390,844; im=page(W,H,k); top(im,W,k); s=S_
    text(im,(16*k,112*k),'FEATURED VARIANT',F('C',11*k),MUT,'la',1.5*k); put(im,face(362,250,'panel','normal',k),14,132,k); im.alpha_composite(card(342,140,k,[(s,'A','white',.18,.90,.66),(s,'W','white',.38,.92,.76),(s,'D','white',.63,.95,.82),(s,'K','white',.87,.90,.66)],5),(24*k,142*k))
    text(im,(28*k,294*k),'MENAGERIE',F('C',16*k),INK,'la',1.0*k); text(im,(28*k,317*k),'Dragons, archers and wizards on a normal board.',F('Regular',12*k),MUT); btn(im,26,340,210,34,k,'Play','play',kind='main'); btn(im,246,340,118,34,k,'View',kind='quiet')
    text(im,(16*k,402*k),'SIGNATURE GAMES',F('C',11*k),MUT,'la',1.5*k); text(im,(374*k,402*k),'All',F('SemiBold',12*k),INK,'ra')
    for i,(nm,tx,pc) in enumerate(VAR):
        X=14+i*168; c2=Image.new('RGBA',(170*k,190*k),(0,0,0,0)); c2.alpha_composite(face(158,176,'panel','normal',k,seed=4+i)); c2.alpha_composite(card(142,104,k,pc,11+i*4),(14*k,14*k)); text(c2,(16*k,128*k),nm,F('C',13*k),INK,'la',.6*k); text(c2,(16*k,150*k),tx,F('Regular',11*k),MUT); w=min(170,W-X+6); im.alpha_composite(c2.crop((0,0,w*k,190*k)),((X-6)*k,416*k))
    text(im,(16*k,618*k),'YOUR GAMES',F('C',11*k),MUT,'la',1.5*k); put(im,face(362,56,'panel','normal',k,seed=9),14,636,k); im.alpha_composite(card(40,40,k,[(s,'N','white',.5,.93,.86)],7),(22*k,644*k)); text(im,(74*k,650*k),'Classic, move 14',F('SemiBold',13*k),INK); text(im,(74*k,669*k),'Your turn',F('Regular',11.5*k),MUT); btn(im,278,646,88,36,k,'Resume',size=12.5)
    btn(im,14,712,362,52,k,'PLAY','play',kind='main',size=16,cap=True); nav(im,W,H,k); return im
def play(k=3):
    W,H=390,844; im=page(W,H,k,seed=14); top(im,W,k); s='marble'; B=358; q=B/8; bx,by=16,164
    def who(y,n,sub,t,mine): put(im,face(362,44,'panel','normal',k,seed=6),14,y,k); im.alpha_composite(tint(icon('player' if mine else 'computer',22,k),INK),(24*k,int((y+11)*k))); text(im,(56*k,(y+7)*k),n,F('SemiBold',13*k),INK); text(im,(56*k,(y+24)*k),sub,F('Regular',11*k),MUT); text(im,(364*k,(y+22)*k),t,F('SemiBold',16*k),INK,'rm')
    who(108,'Computer','Medium','4:12',0); put(im,face(B+4,B+4,'well','normal',k),bx-2,by-2,k)
    P={(0,0):'r',(1,0):'n',(2,0):'b',(3,0):'q',(4,0):'k',(5,0):'w',(7,0):'r',(0,1):'p',(1,1):'p',(2,1):'p',(5,1):'p',(6,1):'p',(7,1):'p',(3,3):'p',(5,2):'n',(4,4):'P',(3,4):'P',(2,5):'N',(0,6):'P',(1,6):'P',(2,6):'P',(5,6):'P',(6,6):'P',(7,6):'P',(0,7):'R',(2,7):'D',(3,7):'Q',(4,7):'K',(5,7):'B',(6,7):'W',(7,7):'R'}
    for j in range(8):
        for i in range(8):
            sq=Image.open(f'{R}board-squares/stone_{"dark" if (i+j)%2 else "light"}.png').convert('RGBA').resize((round(q*k)+1,)*2,Image.LANCZOS); X,Y=int((bx+i*q)*k),int((by+j*q)*k); im.paste(sq,(X,Y)); p=P.get((i,j))
            if (i,j) in((4,4),(3,3)): y,x=np.mgrid[0:sq.height,0:sq.width]; e=np.minimum(np.minimum(x,sq.width-1-x),np.minimum(y,sq.height-1-y)); a=np.exp(-(e/(q*k*.12))**1.4)*235+22; im.alpha_composite(Image.fromarray(np.dstack([haze((x+y)/(2*sq.width),np.full(x.shape,.12)),a]).clip(0,255).astype('uint8')),(X,Y))
            if p: g=Image.open(f'{s}/{ {"W":"W2"}.get(p.upper(),p.upper())}_{"white" if p.isupper() else "black"}.png').convert('RGBA').resize((round(q*k*.94),)*2,Image.LANCZOS); im.alpha_composite(g,(int(X+q*k*.03),int(Y+q*k*.04)))
    who(532,'Devan','Your turn','4:40',1)
    put(im,face(362,72,'panel','normal',k,seed=4),14,588,k)
    for i,(n,t) in enumerate((('undo','Undo'),('hint','Hint'),('flip-board','Flip'),('sound-on','Sound'),('resign','Resign'))): cx=14+(i+.5)*362/5; im.alpha_composite(tint(icon(n,24,k),CORAL if n=='resign' else INK),(int((cx-12)*k),600*k)); text(im,(cx*k,642*k),t,F('Medium',10.5*k),CORAL if n=='resign' else (200,208,218,255),'mm')
    btn(im,14,676,176,44,k,'New game','plus'); btn(im,200,676,176,44,k,'Move list','move-list',kind='quiet'); 
    for i,n in enumerate(('first-move','chevron-left','chevron-right','last-move')): btn(im,14+i*92.7,728,84,38,k,'',n,kind='quiet',isz=20)
    nav(im,W,H,k,1); return im
def sheet():
    k=3; A,B=frame(home(k),k),frame(play(k),k); w=430; o=Image.new('RGBA',((390*2+30+w+15)*k,844*k),(9,12,14,255)); o.paste(A,(0,0)); o.paste(B,(405*k,0)); X=825; T=lambda x,y,t,f=11: text(o,((X+x)*k,y*k),t,F('Medium',int(f*k)),MUT)
    put(o,face(w,844-2,'panel','normal',k,r=4),X,1,k)
    for i,(kd,t) in enumerate((('main','Play'),('second','Resume'),('quiet','View'),('danger','Resign'))):
        for j,(st,l) in enumerate((('normal','Normal'),('pressed','Pressed'),('focus','Selected'),('disabled','Off'))):
            if i==0: T(20+j*100,18,l)
            btn(o,X+18+j*100,40+i*56,90,42,k,t,None,kd,st,13)
    y0=276
    for i,n in enumerate(('undo','hint','sound-on','settings')): btn(o,X+18+i*60,y0,48,48,k,'',n,'second','normal' if i else 'pressed',isz=22)
    put(o,toggle(1,k=k),X+276,y0+9,k); put(o,toggle(0,k=k),X+346,y0+9,k)
    for i,q in enumerate((tick(1,k),tick(0,k),tick(1,k,True),tick(0,k,True))): put(o,q,X+18+i*36,y0+66,k)
    t,f,kn=slider(k); put(o,t.resize((int(t.width*.74),t.height)),X+178,y0+74,k); f=f.resize((int(f.width*.74),f.height)); put(o,f.crop((0,0,int(f.width*.55),f.height)),X+178,y0+74,k); put(o,kn,X+278,y0+66,k)
    put(o,face(390,42,'well','focus',k),X+18,y0+106,k); text(o,((X+32)*k,(y0+127)*k),'Name your piece',F('Regular',13*k),MUT,'lm')
    names=sorted(IC); y1=y0+166
    for i,n in enumerate(names): o.alpha_composite(icon(n,24,k),(int((X+20+(i%10)*39.6)*k),int((y1+(i//10)*48)*k)))
    o=o.convert('RGB'); o=o.resize((o.width//2,o.height//2),Image.LANCZOS); o.save(R+'buttons-v2/dark-menu-and-buttons.png',optimize=True); o.save('t.png'); print(o.size)
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
