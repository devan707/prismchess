# v2.py : the halfway look (dark board, bright bold steel letters, one wide see-through spectrum). No credits.
import sys,math,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
import scene as sc, logo as lg
from scene import S,ss,piece,facets,TALL,WIDE
R='/mnt/project-files/ludo-prism-chess/'
#            red          orange       yellow       green       cyan         blue        violet
SP=np.array([(196,10,30),(240,70,8),(250,186,10),(40,176,62),(0,164,200),(24,74,224),(112,24,188)],float)
H2=(96,[[(0,100),(0,18),(-6,11),(-6,-18),(9,-18),(9,-4),(24,-4),(24,-18),(39,-18),(39,11),(33,18),(33,40),(63,40),(63,18),(57,11),(57,-18),(72,-18),(72,-4),(87,-4),(87,-18),(102,-18),(102,11),(96,18),(96,100),(63,100),(63,66),(33,66),(33,100)]],[],[])
C2=dict(lg.CUT,H=H2)
def spec(t):
    t=np.clip(t,0,1)*6; o=np.zeros(t.shape+(3,)); w=np.zeros(t.shape)
    for i in range(7): g=np.exp(-((t-i)/.62)**2); o+=SP[i]*g[...,None]; w+=g
    return o/w[...,None]
def letters(word,k=4.2,kind='steel',seed=3,F=2.6,fat=3.4,gap=17,u0=0,u1=1):
    pad=60; C=C2; W=sum(C[c][0] for c in word)+gap*(len(word)-1); w,h=int((W+2*pad)*k),int((126+2*pad)*k); m=lg.canvas(w,h); fm=Image.new('F',(w,h),-1); d=ImageDraw.Draw(m); df=ImageDraw.Draw(fm); lm=lg.canvas(w,h); dl=ImageDraw.Draw(lm); x=pad; oy=pad+13; tops=[]
    for c in word:
        cw,ad,su,ln=C[c]; f=lambda p:[((x+a)*k,(oy+b)*k) for a,b in p]
        one=lg.canvas(w,h); do=ImageDraw.Draw(one)
        for p in ad: do.polygon(f(p),fill=255)
        for p in su: do.polygon(f(p),fill=0)
        M1=nd.distance_transform_cdt(np.asarray(one)<128,metric='chessboard')<=fat*k; m=Image.fromarray(np.maximum(np.asarray(m),(M1*255).astype('uint8')))
        if c=='I':
            e=fat; q=lambda *p:f(p); T,Bt,A1,A2,B1,B2=(21,-26-e*1.5),(21,112+e*1.5),(-e,4-e*.6),(42+e,4-e*.6),(-e,92+e*.6),(42+e,92+e*.6); Ct,Cb=(24,16),(24,82)
            for p,v in(((T,A1,Ct),1.),((T,Ct,A2),.66),((A1,B1,Cb,Ct),.84),((A2,B2,Cb,Ct),.40),((B1,Bt,Cb),.58),((B2,Bt,Cb),.24)): df.polygon(q(*p),fill=v)
            for p in((T,Ct),(A1,Ct,A2),(Ct,Cb),(B1,Cb,B2),(Cb,Bt)): dl.line(q(*p),fill=255,width=int(1.9*k))
        x+=cw+gap
    M=ss(.35,.65,nd.gaussian_filter(np.asarray(m).astype(float)/255,1.)); fm=np.asarray(fm); L=np.array([-.45,-.80,.40]); L/=np.linalg.norm(L); yy,xx=np.mgrid[0:h,0:w].astype(float)
    din=nd.distance_transform_edt(M>.5); g=nd.gaussian_filter(din,.7*F); gy,gx=np.gradient(g); n=np.hypot(gx,gy)+1e-6; a=np.round(np.arctan2(-gy,-gx)/(math.pi/8))*(math.pi/8); wb=5.6*k; bev=1-ss(wb-1.2,wb+1.2,din)
    face=np.cos(a)*L[0]+np.sin(a)*L[1]                       # -1 turned away, 1 to the light
    ty=(yy-(oy-fat)*k)/((100+2*fat)*k)                        # 0 top of the letter, 1 foot
    # face: brushed bright steel, one hard cut line across it
    cut=(ty+ (xx/w-.5)*.16); fl=np.where(cut<.50,.99-.16*cut/.5,.70+.17*(cut-.5)/.5); br=nd.gaussian_filter1d(np.random.default_rng(seed).normal(size=(h,1))*np.ones((1,w)),1.2,axis=0)*.018; fl=fl+br
    tint=np.array([.955,.985,1.03]); c=fl[...,None]*tint
    if kind=='glass':
        u=u0+(u1-u0)*np.clip((xx-pad*k)/(W*k),0,1); col=spec(np.clip(u*1.06-.03,0,1))/255; lum=np.where(cut<.50,1.02-.30*cut/.5,.50+.32*(cut-.5)/.5)
        c=col*lum[...,None]; hi=np.where(cut<.50,.13*(1-cut/.5),.0)+.05*np.exp(-((din-wb*2.1)/(wb*.8))**2); c=c+(1-c)*np.clip(hi,0,1)[...,None]
    bl=np.where(face>0,.72+.36*face,.46+.42*face); bc=np.clip(bl,.05,1.08)[...,None]*np.array([.94,.98,1.04]); c=c*(1-bev[...,None])+bc*bev[...,None]
    ed=np.exp(-((din-wb)/(.55*k))**2)*(M>.5); up=np.clip(face,0,1); c=c+(1-c)*(ed*up*.8)[...,None]; c=c*(1-(ed*np.clip(-face,0,1)*.45)[...,None])
    I=fm>=0; v=fm.clip(0,1)
    ic=(.16+.86*v)[...,None]*np.array([.95,.985,1.03]); 
    if kind=='glass' and I.any(): ty2=(yy-yy[I].min())/(np.ptp(yy[I])+1); k2=.62*ss(.40,.95,ty2)[...,None]; ic=ic*(1-k2)+ic*spec(np.clip((xx-xx[I].min())/(np.ptp(xx[I])+1),0,1))/255*1.9*k2   # clear at the top, colour gathers at the foot
    if I.any(): c=np.where((I&(M>.5))[...,None],ic,c); q=ss(.3,.7,nd.gaussian_filter(np.asarray(lm).astype(float)/255,1.))*M; c=c*(1-q[...,None]*.9)+q[...,None]*.9*np.array([.98,1,1.])
    D=nd.distance_transform_edt(M<.5); r=5.6*k; o=1-ss(r-1.2,r+1.2,D); hair=0
    # thin steel hairline outside the black, so the outline itself stays visible on a dark screen
    r2=r+1.25*k; o2=1-ss(r2-1.2,r2+1.2,D); base=np.array([.018,.026,.036])*np.ones((h,w,1)); hl=(o2-o).clip(0,1)*.0
    c=c*M[...,None]+base*(1-M[...,None]); img=np.dstack([c.clip(0,1),np.maximum(M,o)]); return Image.fromarray((img*255).round().astype('uint8'))
def titles():
    lg.O=R+'title/'
    for tag,kd in(('bright-steel','steel'),('steel-rainbow-glass','glass')):
        W=[letters('PRISM',kind=kd,seed=3),letters('CHESS',kind=kd,seed=8)]
        a,b=lg.crop(W[0],2),lg.crop(W[1],2); s=lg.crop(lg.stack(a,b,96,scale_b=.965),2)
        al=np.asarray(s.getchannel('A'))[:10]; ic=np.nonzero(al.max(0)>128)[0].mean(); ex=int(round(s.width-2*ic)); q=Image.new('RGBA',(s.width+abs(ex),s.height),(0,0,0,0)); q.paste(s,(max(0,ex),0))
        l=lg.crop(lg.line(W[0],W[1],70),4)
        for n,i in(('stacked',q),('one-line',l)): i=lg.fit(i,2000); f=f'{R}title/title-v2-{tag}_{n}'; i.save(f+'.png',optimize=True); i.save(f+'.webp',quality=92,method=6); print(n,i.size)
def light(im,x,y,cx,y0,half0,y1,half1,hor,k=1.,seed=2):
    """one wide see-through spectrum; returns new image and the light map used to tint pieces"""
    q=np.clip((y-y0)/(y1-y0),0,1.2); half=half0+(half1-half0)*q; t=(x-cx)/np.maximum(half,1)/2+.5
    soft=.05+.085*q; m=ss(-soft,soft*1.3,t)*ss(-soft,soft*1.3,1-t)*ss(y0-2,y0+half0*.8,y)
    r=np.random.default_rng(seed); n1=np.interp(np.clip(t,0,1)*400,np.arange(401),nd.gaussian_filter1d(r.normal(size=401),5)*3.2); ray=1+.10*np.clip(n1,-1.4,1.4)*(1-.6*q)
    fall=(.92*np.exp(-q*1.35)+.10)*ray*k; col=spec((t-.02)/.96); a=np.clip(m*fall,0,1); return col,a,t
def screen(im,x,y,W,H,tall,cx,py,pr,hor,near,amt=1.):
    ey=py+pr*.40; ex=W*(.47 if tall else .36); col,a,t=light(im,x,y,cx,ey,pr*.40,near,ex,hor)
    lum=im.mean(2)/255; air=(y<hor)
    al=np.where(air,a*.66,a*.62)*amt; g=np.where(air,1.,.60+1.05*lum); im=im*(1-al[...,None]*.80)+col*(al*g)[...,None]*1.18
    gl=nd.gaussian_filter(np.where(air,a,a*.5),W*.03)*.16*amt; return im+spec(t)*gl[...,None],col,a
def crystal(s,cx,py,pr):
    k=3; n=int(pr*2.8); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); M=n*k/2; P=lambda a,b:(M+a*pr*k,M+b*pr*k)
    T,A_,B_,C1,C2,Bt=P(0,-1.06),P(-.86,.30),P(.86,.30),P(-.32,.47),P(.32,.47),P(0,1.02)
    F=(([T,A_,C1],(128,150,160),-.10),([T,C1,C2],(40,56,66),0),([T,C2,B_],(18,28,36),.10),([A_,C1,Bt],(52,64,74),-.16),([C1,C2,Bt],(24,34,42),0),([C2,B_,Bt],(14,20,28),.16)); sh=Image.new('F',l.size,0); ds=ImageDraw.Draw(sh)
    for q,c,o in F: d.polygon(q,fill=c+(250,)); ds.polygon(q,fill=o)
    d.polygon([T,P(-.50,-.27),P(-.30,-.16)],fill=(214,228,236,190)); d.polygon([T,P(.12,.10),P(-.10,.47),C1],fill=(58,78,88,120)); d.polygon([P(.30,-.38),P(.62,-.08),P(.44,.14)],fill=(44,62,74,200))
    a=np.asarray(l).astype(float); yy,xx=np.mgrid[0:n*k,0:n*k]; X=(xx-M)/(pr*k); Y=(yy-M)/(pr*k); off=np.asarray(sh); ins=(a[...,3]>0)
    # white light enters at the point, widens, then bends into colour; each face shifts it a little
    q=np.clip((Y+1.0)/1.0,0,1); wc=.012+.26*q**1.5; w=np.exp(-(X/wc)**2)*ss(-1.05,-.95,Y)*(1-ss(-.35,.36,Y))*.85; c=a[...,:3]*(1-w[...,None])+np.array([250,254,255.])*w[...,None]
    hw=.17+.52*np.clip((Y+.35)/1.0,0,1); t=(X+off*.55)/hw/2+.5; m=ss(-.30,.30,Y)*np.exp(-np.maximum(np.abs(t-.5)-.40,0)**2/.02)*(1-.35*ss(.5,1.,Y)); br=np.where(off<-.05,1.18,np.where(off>.05,.82,1.)); cs=spec(t)*br[...,None]; m=m*.78*ins; c=c*(1-m[...,None])+cs*m[...,None]*1.12; a[...,:3]=c; l=Image.fromarray(a.clip(0,255).astype('uint8')); d=ImageDraw.Draw(l,'RGBA')
    ln=Image.new('RGBA',l.size,(0,0,0,0)); dl=ImageDraw.Draw(ln)
    for p,wd,c in(([T,C1,Bt],.016,(230,240,246,150)),([T,C2,Bt],.016,(230,240,246,150)),([A_,C1,C2,B_],.020,(230,240,246,190)),([T,B_,Bt,A_,T],.040,(214,228,238,255))): dl.line(p,fill=c,width=int(wd*pr*k),joint='curve')
    dl.line([T,A_],fill=(255,255,255,255),width=int(.05*pr*k)); l.alpha_composite(ln); l=l.resize((n,n),Image.LANCZOS)
    o=l.getchannel('A').filter(ImageFilter.GaussianBlur(pr*.12)).point(lambda v:int(v*.45)); G=Image.new('RGBA',l.size,(140,190,200,0)); G.putalpha(o); G.alpha_composite(l); s.p.alpha_composite(G,(int(cx-n/2),int(py-n/2)))
def scene2(W,H,tall,pcs):
    s=S(W,H,.56 if tall else .50,.5,.345 if tall else .315,170 if tall else 118,.85 if tall else .885,.8); x,y=s.x,s.y; cx,py,pr=s.cx,s.py,s.pr
    s.im=facets(W,H,15 if tall else 20,9,8,46,(.40,1.0,.80)); s.im*=(1-.72*ss(.25,1.15,np.hypot((x-cx)/(W*.62),(y-py)/(H*.60))))[...,None]
    hor,near=s.hor,s.near; yy=np.clip((y-hor)/(near-hor),0,1); sc_=.18+.82*yy; z0=1/.18; v=(z0-1/sc_)/(z0-1); wide=2.7 if tall else 1.75; farw=wide*W*.5; u=(x-cx)/(farw*sc_); cols,rows=(8 if tall else 16),8
    on=(y>=hor)*(y<=near)*(1-ss(1-.0035/np.maximum(sc_,.2),1,np.abs(u))); cu=(u+1)/2*cols; cv=v*rows; iu,iv=np.floor(cu),np.floor(cv); chk=(iu+iv)%2; r=np.random.default_rng(3).uniform(-1,1,(rows+2,cols+2)); jit=r[iv.astype(int).clip(0,rows),iu.astype(int).clip(0,cols)]; bev=np.where(cu-iu+cv-iv<1,1.,-1.)*.5
    s.add(np.where(chk[...,None]<1,np.array([92,108,116.]),np.array([17,24,28.]))*(1+.13*jit+.06*bev)[...,None]*(.62+.55*yy)[...,None],on)
    dv=np.gradient(cv,axis=0)+1e-6; gu=np.abs(cu-np.round(cu))*farw*sc_*2/cols; gv=np.abs(cv-np.round(cv))/np.abs(dv); lw=.7*sc_+.5; s.add(np.array([150,170,178.]),on*np.maximum(1-ss(lw,lw+1.2,gu),1-ss(lw,lw+1.2,gv))*.38)
    th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-cx)/farw)<=1); 
    dist=np.abs(x-cx); m=(y<py-pr*.80); w=pr*.030; s.im+=np.array([170,215,215.])*(np.exp(-(dist/(w*3.4))**2)*m*.36)[...,None]; s.add(np.array([250,253,255.]),(1-ss(w-1,w+1,dist))*m*.97)
    back=[p for p in pcs if p[1]=='black']; front=[p for p in pcs if p[1]!='black']; base=s.im.copy()
    s.pil()
    for p,c,X,Y,z in back: s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    im=np.asarray(s.p.convert('RGB')).astype(float); im,col,a=screen(im,x,y,W,H,tall,cx,py,pr,hor,near); s.im=im
    fr=ed[...,None]*1.; ce=spec((x-cx)/(W*(.94 if tall else .72))+.5); s.im=s.im*(1-fr)+(np.array([60,74,82.])*.72+ce*.26*(a.max(0)[None,:]>0)[...,None])*fr; s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80); s.add(np.array([170,186,196.]),(np.abs(y-near)<1.6)*(np.abs((x-cx)/farw)<=1)*.7)
    s.pil(); crystal(s,cx,py,pr); before=np.asarray(s.p).astype(float)[...,:3]
    for p,c,X,Y,z in front: s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    aft=np.asarray(s.p).astype(float)[...,:3]; mk=nd.gaussian_filter((np.abs(aft-before).max(2)>14).astype(float),1.2)*(y<near+2)   # light falling on the front pieces
    lum=aft.mean(2)/255; k=(a*mk*.62*ss(.15,.8,lum))[...,None]; aft=aft*(1-k)+(aft*.45+col*1.02*.62)*k; s.p=Image.fromarray(aft.clip(0,255).astype('uint8')).convert('RGBA'); return s
def save(s,name): im=s.p.convert('RGB'); im.save(f'{R}screens/{name}.png',optimize=True); im.save(f'{R}screens/{name}.webp',quality=90,method=6); print(name,im.size,os.path.getsize(f'{R}screens/{name}.webp')//1024,'KB')
def tall(): save(scene2(1080,2160,1,TALL),'loading_v2_tall')
def wide(): save(scene2(1920,1080,0,WIDE),'loading_v2_wide')
def icon():
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(y-420)/640)))[...,None]
    im=s.im; ang=np.degrees(np.arctan2(x-512,np.maximum(y-300,1e-3))); t=ang/136+.5; rr=np.hypot(x-512,y-300)/800; m=ss(-.03,.05,t)*ss(-.03,.05,1-t)*(y>300)*np.clip(1.05-.45*rr,0,1); col=spec(t); s.im=im*(1-m[...,None]*.86)+col*m[...,None]*.98
    s.pil(); crystal(s,512,412,368); q=piece('stone','N','white'); q=q.crop(q.getchannel('A').getbbox()); H=800; q=q.resize((round(q.width*H/q.height),H),Image.LANCZOS); o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(512-q.width/2-6),190)); a=np.asarray(o).astype(float); a[...,:3]=np.clip(a[...,:3]*1.12+6,0,255); o=Image.fromarray(a.astype('uint8'))
    e=Image.new('RGBA',(N,N),(4,8,10,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(23)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o); im=s.p.convert('RGB')
    for z in(1024,512,192,64): im.resize((z,z),Image.LANCZOS).save(R+f'screens/app_icon_v2_{z}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save(R+'title/logo-mark-v2.png')
def show():
    import preview as p; T=('title-v2-bright-steel','title-v2-steel-rainbow-glass'); h,w=1500,750; o=Image.new('RGB',(w*2+490,h),(255,255,255)); d=ImageDraw.Draw(o)
    for i,t in enumerate(T): o.paste(p.comp('loading_v2_tall',t,0,dark=True).resize((w,h),Image.LANCZOS),(i*(w+30),0))
    im=Image.open(R+'screens/app_icon_v2_1024.png'); X=w*2+60
    def rnd(i,z): i=i.resize((z,z),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(z*4,z*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,z*4,z*4),z*4*.215,fill=255); i.putalpha(m.resize((z,z),Image.LANCZOS)); return i
    for z,X2,Y in((380,X+5,30),(180,X+5,430),(64,X+215,430)): q=rnd(im,z); o.paste(q,(X2,Y),q)
    y=650
    for bg in((8,30,24),(246,246,248)):
        for t in T: d.rounded_rectangle((X-10,y,X+400,y+104),14,fill=bg); q=Image.open(R+f'title/{t}_one-line.png'); q=q.resize((380,round(q.height*380/q.width)),Image.LANCZOS); o.paste(q,(X+5,y+52-q.height//2),q); y+=120
    for bg in((8,30,24),(246,246,248)):
        d.rounded_rectangle((X-10,y,X+400,y+60),14,fill=bg)
        for i,t in enumerate(T): q=Image.open(R+f'title/{t}_one-line.png'); q=q.resize((160,round(q.height*160/q.width)),Image.LANCZOS); o.paste(q,(X+15+i*195,y+30-q.height//2),q)
        y+=76
    o.save(R+'title/halfway-look-two-versions.png',optimize=True); o.save('/home/user/pc/t2.png')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
