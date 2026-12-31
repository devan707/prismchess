# v4.py : THE LOOK. Hazy pastel colour seen through frosted glass, over black stone, silver letters and white marble.
# Colours are the game's own (src/styles.css, prism-aura-bg). No credits.
import sys,math,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from scene import S,ss,piece,facets,TALL,WIDE
from v2 import R,save
def ok(L,C,h):
    a,b=C*math.cos(math.radians(h)),C*math.sin(math.radians(h)); l,m,s=(L+.3963377774*a+.2158037573*b)**3,(L-.1055613458*a-.0638541728*b)**3,(L-.0894841775*a-1.2914855480*b)**3
    r=np.array([4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s]).clip(0,1); return np.where(r<=.0031308,12.92*r,1.055*r**(1/2.4)-.055)*255
AURA=[(.04,ok(.78,.165,18)),(.27,ok(.87,.145,72)),(.50,ok(.87,.145,158)),(.74,ok(.77,.155,255)),(.98,ok(.78,.17,318))]
def cloud(h,w,sc,seed): r=np.random.default_rng(seed); z=nd.zoom(r.normal(size=(int(h/sc)+4,int(w/sc)+4)),sc,order=3)[:h,:w]; return z/(z.std()+1e-6)
def haze(t,milk):
    """blended pastel: the five aura colours melt into each other, milk adds frosted white"""
    c=0; W=0
    for k,v in AURA: g=np.exp(-((t-k)/.155)**2)+1e-6; c=c+v*g[...,None]; W=W+g
    c=c/W[...,None]; return c*(1-milk[...,None])+np.array([238,240,248.])*milk[...,None]
def fan(x,y,W,H,cx,y0,h0,y1,h1,seed=7,x1=None):
    h,w=x.shape; q=np.clip((y-y0)/(y1-y0),0,1.15); hh=h0+(h1-h0)*q; n1=cloud(h,w,W*.16,seed); n2=cloud(h,w,W*.09,seed+1); gr=nd.gaussian_filter(np.random.default_rng(seed+2).normal(size=(h,w)),1.1); gr/=gr.std()
    t0=(x-cx-((x1-cx) if x1 is not None else 0)*q)/np.maximum(hh,1)/2+.5; t=t0+(.060*n1+.012*n2)*(.35+.65*q)+.012*gr           # colours wander and the glass scatters them
    milk=np.clip(.13+.58*np.exp(-q*4.6)+.07*cloud(h,w,W*.22,seed+3),.04,.80); so=.17+.10*q; m=ss(-so*.75,so,t0)*ss(-so*.75,so,1-t0)*ss(y0-h0*.5,y0+h0*.9,y)
    a=m*(.80*np.exp(-q*1.05)+.17)*(1+.06*n1+.025*n2+.022*gr); return haze(t,milk),q,np.clip(a,0,1)
def crystal(s,cx,py,pr,seed=3):
    k=3; n=int(pr*2.8); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); M=n*k/2; P=lambda a,b:(M+a*pr*k,M+b*pr*k)
    T,A_,B_,C1,C2,Bt=P(0,-1.06),P(-.86,.30),P(.86,.30),P(-.32,.47),P(.32,.47),P(0,1.02)
    F=(([T,A_,C1],(118,136,150),.62),([T,C1,C2],(46,60,72),.30),([T,C2,B_],(18,26,36),.10),([A_,C1,Bt],(66,78,92),.66),([C1,C2,Bt],(34,44,56),.50),([C2,B_,Bt],(18,26,36),.34)); fr=Image.new('F',l.size,0); df=ImageDraw.Draw(fr)
    for q,c,f in F: d.polygon(q,fill=c+(250,)); df.polygon(q,fill=f)
    d.polygon([T,P(.12,.10),P(-.10,.47),C1],fill=(62,80,92,110)); d.polygon([P(.30,-.38),P(.62,-.08),P(.44,.14)],fill=(44,60,74,190))
    a=np.asarray(l).astype(float); N=n*k; yy,xx=np.mgrid[0:N,0:N]; X=(xx-M)/(pr*k); Y=(yy-M)/(pr*k); f=np.asarray(fr); ins=a[...,3]>0; c=a[...,:3]
    q=np.clip((Y+1.)/1.0,0,1); w=np.exp(-(X/(.02+.30*q**1.4))**2)*ss(-1.05,-.92,Y)*(1-ss(-.25,.55,Y))*.72; c=c*(1-w[...,None])+np.array([246,249,255.])*w[...,None]
    n1=cloud(N,N,N*.13,seed); gr=nd.gaussian_filter(np.random.default_rng(seed).normal(size=(N,N)),1.6); gr/=gr.std(); t=X/(.34+.62*np.clip((Y+.4)/1.0,0,1))/2+.5+.10*n1+.02*gr+(f-.4)*.12
    m=ss(-.60,.35,Y)*(.34+.80*f)*(1+.06*n1); milk=np.clip(.10+.22*f+.06*n1,.05,.8); c=c*(1-m[...,None]*.88)+haze(t,milk)*m[...,None]*.90
    a[...,:3]=np.where(ins[...,None],c,a[...,:3]); l=Image.fromarray(a.clip(0,255).astype('uint8')); ln=Image.new('RGBA',l.size,(0,0,0,0)); dl=ImageDraw.Draw(ln)
    for p,wd,q in(([T,C1,Bt],.016,(240,244,250,150)),([T,C2,Bt],.016,(240,244,250,130)),([A_,C1,C2,B_],.020,(240,244,250,170)),([T,B_,Bt,A_,T],.040,(218,228,240,255))): dl.line(p,fill=q,width=int(wd*pr*k),joint='curve')
    dl.line([T,A_],fill=(255,255,255,255),width=int(.05*pr*k)); l.alpha_composite(ln); l=l.resize((n,n),Image.LANCZOS)
    o=l.getchannel('A').filter(ImageFilter.GaussianBlur(pr*.13)).point(lambda v:int(v*.42)); G=Image.new('RGBA',l.size,(176,186,220,0)); G.putalpha(o); G.alpha_composite(l); s.p.alpha_composite(G,(int(cx-n/2),int(py-n/2)))
def stage(W,H,tall,beam=1):
    s=S(W,H,.56 if tall else .50,.5,.345 if tall else .315,170 if tall else 118,.85 if tall else .885,.8); x,y=s.x,s.y; cx,py,pr=s.cx,s.py,s.pr
    s.im=facets(W,H,15 if tall else 20,9,8,46,(.40,1.0,.80)); s.im*=(1-.72*ss(.25,1.15,np.hypot((x-cx)/(W*.62),(y-py)/(H*.60))))[...,None]
    hor,near=s.hor,s.near; yy=np.clip((y-hor)/(near-hor),0,1); sc_=.18+.82*yy; z0=1/.18; v=(z0-1/sc_)/(z0-1); wide=2.7 if tall else 1.75; farw=wide*W*.5; u=(x-cx)/(farw*sc_); cols,rows=(8 if tall else 16),8; s.farw=farw
    on=(y>=hor)*(y<=near)*(1-ss(1-.0035/np.maximum(sc_,.2),1,np.abs(u))); cu=(u+1)/2*cols; cv=v*rows; iu,iv=np.floor(cu),np.floor(cv); chk=(iu+iv)%2; r=np.random.default_rng(3).uniform(-1,1,(rows+2,cols+2)); jit=r[iv.astype(int).clip(0,rows),iu.astype(int).clip(0,cols)]; bev=np.where(cu-iu+cv-iv<1,1.,-1.)*.5
    s.add(np.where(chk[...,None]<1,np.array([92,108,116.]),np.array([17,24,28.]))*(1+.13*jit+.06*bev)[...,None]*(.62+.55*yy)[...,None],on)
    dv=np.gradient(cv,axis=0)+1e-6; gu=np.abs(cu-np.round(cu))*farw*sc_*2/cols; gv=np.abs(cv-np.round(cv))/np.abs(dv); lw=.7*sc_+.5; s.add(np.array([150,170,178.]),on*np.maximum(1-ss(lw,lw+1.2,gu),1-ss(lw,lw+1.2,gv))*.38)
    if not beam: return s
    dist=np.abs(x-cx); m=(y<py-pr*.80); w=pr*.030; s.im+=np.array([190,205,225.])*(np.exp(-(dist/(w*3.8))**2)*m*.34)[...,None]; s.add(np.array([250,252,255.]),(1-ss(w*.5,w*1.4,dist))*m*.96); return s
def scene4(W,H,tall,pcs,front='marble'):
    s=stage(W,H,tall); x,y=s.x,s.y; cx,py,pr,hor,near=s.cx,s.py,s.pr,s.hor,s.near; th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-cx)/s.farw)<=1)
    back=[p for p in pcs if p[1]=='black']; fr_=[p for p in pcs if p[1]!='black']; s.pil()
    for p,c,X,Y,z in back: s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    im=np.asarray(s.p.convert('RGB')).astype(float); c,q,a=fan(x,y,W,H,cx,py+pr*.40,pr*.44,near,W*(.52 if tall else .40)); lum=im.mean(2)/255; air=y<hor
    al=a*np.where(air,.80,.66); g=np.where(air,1.,.62+1.0*lum); im=im*(1-al[...,None]*.66)+c*(al*g)[...,None]*1.10; gl=nd.gaussian_filter(np.where(air,a,a*.5),W*.035)*.15; im=im+c*gl[...,None]
    s.im=im; f=ed[...,None]*1.; ce=haze((x-cx)/(W*.98)+.5,np.full(x.shape,.3)); s.im=s.im*(1-f)+(np.array([60,74,82.])*.80+ce*.22)*f; s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80); s.add(np.array([170,186,196.]),(np.abs(y-near)<1.6)*(np.abs((x-cx)/s.farw)<=1)*.7)
    s.pil(); crystal(s,cx,py,pr); b4=np.asarray(s.p).astype(float)[...,:3]
    for p,c_,X,Y,z in fr_: s.place('statue' if c_=='hero' else front,p,'white',X*W,Y*H,z,refl=.22)
    aft=np.asarray(s.p).astype(float)[...,:3]; mk=nd.gaussian_filter((np.abs(aft-b4).max(2)>14).astype(float),1.2)*(y<near+2); lum=aft.mean(2)/255; k=(nd.gaussian_filter(a,W*.012)*mk*.42*ss(.15,.8,lum))[...,None]; aft=aft*(1-k)+(aft*.45+c*.60)*k; s.p=Image.fromarray(aft.clip(0,255).astype('uint8')).convert('RGBA'); return s
HT=[('V','black',.155,.632,215),('B','black',.325,.628,200),('Q','black',.5,.624,205),('L','black',.675,.628,215),('T','black',.845,.632,205),('N','white',.150,.752,300),('K','white',.320,.728,285),('D','white',.690,.735,345),('R','white',.862,.752,280),('HERO','hero',.5,.838,600)]
HW=[('V','black',.345,.605,150),('B','black',.455,.60,140),('L','black',.545,.60,150),('T','black',.655,.605,145),('R','white',.175,.735,235),('N','white',.275,.74,255),('Q','white',.385,.73,250),('A','white',.720,.735,250),('TR','white',.825,.735,235),('D','white',.625,.755,300),('K','white',.325,.87,320),('M','white',.690,.87,310),('HERO','hero',.5,.872,470)]
def hero(): save(scene4(1080,2160,1,HT,'statuesoft'),'loading_wizard_tall'); save(scene4(1920,1080,0,HW,'statuesoft'),'loading_wizard_wide')
def tall(): save(scene4(1080,2160,1,TALL),'loading_frost_tall')
def wide(): save(scene4(1920,1080,0,WIDE),'loading_frost_wide')
def icon(pc='N',tag='carved',set_='statue',H=800,dx=-6,y=190,mark=1):
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(y-420)/640)))[...,None]
    c,q,a=fan(x,y,N,N,512,430,190,1040,680,seed=21); a=np.clip(a*1.35,0,.96); s.im=s.im*(1-a[...,None]*.9)+c*a[...,None]*.95
    s.pil(); crystal(s,512,412,368); q=piece(set_,pc,'white'); q=q.crop(q.getchannel('A').getbbox()); q=q.resize((round(q.width*H/q.height),H),Image.LANCZOS); o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(512-q.width/2+dx),y))
    e=Image.new('RGBA',(N,N),(6,9,14,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o); im=s.p.convert('RGB')
    for z in(1024,512,192,64): im.resize((z,z),Image.LANCZOS).save(R+f'screens/app_icon_{tag}_{z}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save(R+f'title/logo-mark-{tag}.png')
def bar():
    f=Image.open(R+'buttons/loading_bar_dark_fill.png').convert('RGBA'); a=np.asarray(f).astype(float); h,w=a.shape[:2]; yy,xx=np.mgrid[0:h,0:w]; ys=np.nonzero(a[...,3].max(1)>10)[0]; v=(yy-ys[0])/(ys[-1]-ys[0]); u=xx/w; st=np.where(v<.48,1.-.17*v/.48,.70+.22*(v-.48)/.52)
    c=np.array([228,234,244.])*np.ones((h,w,1)); hz=haze(u+.05*np.sin(u*9),np.full((h,w),.12)); c=(c*.34+hz*.66)*st[...,None]*1.05; Image.fromarray(np.dstack([c.clip(0,255),a[...,3]]).astype('uint8')).save(R+'buttons/loading_bar_frost_fill.png')
def show():
    import preview as p; h,w=1500,750; o=Image.new('RGB',(w*2+490,h),(255,255,255)); A=p.comp('loading_v2_tall','title-v2-bright-steel',0,dark=True); B=p.comp('loading_frost_tall','title-v2-bright-steel',0,dark=True,fill='loading_bar_frost_fill')
    o.paste(A.resize((w,h),Image.LANCZOS),(0,0)); o.paste(B.resize((w,h),Image.LANCZOS),(w+30,0)); X=w*2+60
    def rnd(i,z): i=i.resize((z,z),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(z*4,z*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,z*4,z*4),z*4*.215,fill=255); i.putalpha(m.resize((z,z),Image.LANCZOS)); return i
    im=Image.open(R+'screens/app_icon_carved_1024.png')
    for z,X2,Y in((380,X+10,40),(180,X+10,450),(64,X+215,450)): q=rnd(im,z); o.paste(q,(X2,Y),q)
    o.save(R+'title/frosted-rainbow-beside-halfway.png',optimize=True); C=p.comp('loading_frost_wide','title-v2-bright-steel',0,dark=True,fill='loading_bar_frost_fill'); C.save(R+'title/frosted-rainbow-wide.png',optimize=True); q=Image.new('RGB',(o.width,o.height+870),(0,0,0)); q.paste(o,(0,0)); q.paste(C.resize((1530,861),Image.LANCZOS),(0,1505)); q.save('/home/user/pc/t.png')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
