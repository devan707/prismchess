# v3.py : light through glass. Uneven dispersion (wide blue and violet, thin warm edge), white beam in from the upper left, colour out at an angle. No credits.
import sys,math,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from scene import S,ss,piece,facets,TALL,WIDE
from v2 import R,save
#      place in the fan (0 = most bent, 1 = least bent) and colour of light there. Blue takes most of the width, as in a real prism
KN=[(0,(58,26,120)),(.10,(88,48,196)),(.26,(74,78,232)),(.44,(58,122,246)),(.60,(84,172,250)),(.71,(140,214,240)),(.78,(196,236,214)),(.84,(246,240,190)),(.895,(255,206,132)),(.945,(246,132,84)),(1,(170,50,46))]
def col(t,q=1.):
    t=np.clip(t,0,1); xs=[k for k,_ in KN]; c=np.stack([np.interp(t,xs,[v[i] for _,v in KN]) for i in range(3)],-1)
    w=np.exp(-np.asarray(q)*4.2)*np.exp(-((t-.60)/.30)**2)*.92+.10*np.exp(-((t-.66)/.16)**2)      # near the glass the colours still overlap, so the middle is white
    return c*(1-w[...,None])+np.array([244,250,255.])*w[...,None]
def fan(x,y,x0,y0,h0,x1,y1,h1,seed=4,k=1.):
    q=np.clip((y-y0)/(y1-y0),0,1.15); c=x0+(x1-x0)*q; h=h0+(h1-h0)*q; t=(x-c)/np.maximum(h,1)/2+.5
    r=np.random.default_rng(seed); g=lambda s,a:nd.gaussian_filter1d(r.normal(size=801),s)*a; X=np.arange(801); T=np.clip(t,0,1)*800
    t=t+(np.interp(T,X,g(60,.35))*.035+.006*np.sin(y/(y1-y0)*7+t*5))*q           # slight wander, nothing ruler straight
    ray=1+np.clip(np.interp(T,X,g(4,2.3)+g(22,4.2)),-.55,.75)*(.62-.30*q)
    sL=.10+.14*q; sR=.035+.03*q; m=ss(-.02,sL,t)*ss(-.02,sR,1-t)*ss(y0-h0*.3,y0+h0*1.1,y); fall=.90*np.exp(-q*1.55)+.13
    return t,q,np.clip(m*fall*ray*k,0,1)
def crystal(s,cx,py,pr,bx=-.40,by=-.86):
    k=3; n=int(pr*2.8); l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); d=ImageDraw.Draw(l); M=n*k/2; P=lambda a,b:(M+a*pr*k,M+b*pr*k)
    T,A_,B_,C1,C2,Bt=P(0,-1.06),P(-.86,.30),P(.86,.30),P(-.32,.47),P(.32,.47),P(0,1.02)
    F=(([T,A_,C1],(116,138,150),-.10),([T,C1,C2],(40,56,66),0),([T,C2,B_],(18,28,36),.12),([A_,C1,Bt],(50,62,74),-.12),([C1,C2,Bt],(24,34,42),0),([C2,B_,Bt],(14,20,28),.14)); sh=Image.new('F',l.size,0); ds=ImageDraw.Draw(sh)
    for q,c,o in F: d.polygon(q,fill=c+(250,)); ds.polygon(q,fill=o)
    d.polygon([T,P(-.50,-.27),P(-.30,-.16)],fill=(206,222,232,150)); d.polygon([T,P(.12,.10),P(-.10,.47),C1],fill=(58,78,88,120)); d.polygon([P(.30,-.38),P(.62,-.08),P(.44,.14)],fill=(44,62,74,200))
    a=np.asarray(l).astype(float); yy,xx=np.mgrid[0:n*k,0:n*k]; X=(xx-M)/(pr*k); Y=(yy-M)/(pr*k); off=np.asarray(sh); ins=a[...,3]>0; c=a[...,:3]
    # path inside the glass: in at the left face (-.42,-.24), bends, out low on the right (.16,.62)
    p0,p1=np.array([-.44,-.26]),np.array([.14,.64]); v=p1-p0; Ln=np.hypot(*v); u=v/Ln; al=((X-p0[0])*u[0]+(Y-p0[1])*u[1])/Ln; pe=(X-p0[0])*(-u[1])*-1+(Y-p0[1])*(-u[0])   # pe>0 to the upper right
    pe=(X-p0[0])*u[1]-(Y-p0[1])*u[0]; pe=pe+off*.35*np.clip(al,0,1); w=.045+.30*np.clip(al,0,1.3)**1.25; t=pe/w/2+.5; m=ss(-.02,.05,al)*ss(-.10,.22,t)*ss(-.05,.10,1-t)*(1-.25*ss(.9,1.4,al))*ins
    br=np.where(off<-.05,1.10,np.where(off>.05,.80,1.)); cs=col(t,np.clip(al,0,2)*.95)*br[...,None]; c=c*(1-(m*.86)[...,None])+cs*(m*.86)[...,None]*1.06
    gl=np.exp(-((X-p0[0])**2+(Y-p0[1])**2)/.018)*ins; c=c+(255-c)*(gl*.85)[...,None]; a[...,:3]=c; l=Image.fromarray(a.clip(0,255).astype('uint8')); ln=Image.new('RGBA',l.size,(0,0,0,0)); dl=ImageDraw.Draw(ln)
    for p,wd,q in(([T,C1,Bt],.016,(230,240,246,150)),([T,C2,Bt],.016,(230,240,246,140)),([A_,C1,C2,B_],.020,(230,240,246,180)),([T,B_,Bt,A_,T],.040,(214,228,238,255))): dl.line(p,fill=q,width=int(wd*pr*k),joint='curve')
    dl.line([T,A_],fill=(255,255,255,255),width=int(.05*pr*k)); l.alpha_composite(ln); l=l.resize((n,n),Image.LANCZOS)
    o=l.getchannel('A').filter(ImageFilter.GaussianBlur(pr*.12)).point(lambda v:int(v*.42)); G=Image.new('RGBA',l.size,(150,190,214,0)); G.putalpha(o); G.alpha_composite(l); s.p.alpha_composite(G,(int(cx-n/2),int(py-n/2)))
def beam(s,x0,y0,x1,y1,w):   # white light travelling in
    x,y=s.x,s.y; L=math.hypot(x1-x0,y1-y0); ux,uy=(x1-x0)/L,(y1-y0)/L; al=(x-x0)*ux+(y-y0)*uy; dist=np.abs((x-x0)*uy-(y-y0)*ux); m=al<L; f=.80+.20*np.clip(al/L,0,1)
    s.im+=np.array([170,205,225.])*(np.exp(-(dist/(w*4.2))**2)*m*.30*f)[...,None]; s.add(np.array([250,253,255.]),(1-ss(w*.45,w*1.5,dist))*m*.95*f)
def scene3(W,H,tall,pcs):
    s=S(W,H,.56 if tall else .50,.5,.345 if tall else .315,170 if tall else 118,.85 if tall else .885,.8); x,y=s.x,s.y; cx,py,pr=s.cx,s.py,s.pr
    s.im=facets(W,H,15 if tall else 20,9,8,46,(.40,1.0,.80)); s.im*=(1-.72*ss(.25,1.15,np.hypot((x-cx)/(W*.62),(y-py)/(H*.60))))[...,None]
    hor,near=s.hor,s.near; yy=np.clip((y-hor)/(near-hor),0,1); sc_=.18+.82*yy; z0=1/.18; v=(z0-1/sc_)/(z0-1); wide=2.7 if tall else 1.75; farw=wide*W*.5; u=(x-cx)/(farw*sc_); cols,rows=(8 if tall else 16),8
    on=(y>=hor)*(y<=near)*(1-ss(1-.0035/np.maximum(sc_,.2),1,np.abs(u))); cu=(u+1)/2*cols; cv=v*rows; iu,iv=np.floor(cu),np.floor(cv); chk=(iu+iv)%2; r=np.random.default_rng(3).uniform(-1,1,(rows+2,cols+2)); jit=r[iv.astype(int).clip(0,rows),iu.astype(int).clip(0,cols)]; bev=np.where(cu-iu+cv-iv<1,1.,-1.)*.5
    s.add(np.where(chk[...,None]<1,np.array([92,108,116.]),np.array([17,24,28.]))*(1+.13*jit+.06*bev)[...,None]*(.62+.55*yy)[...,None],on)
    dv=np.gradient(cv,axis=0)+1e-6; gu=np.abs(cu-np.round(cu))*farw*sc_*2/cols; gv=np.abs(cv-np.round(cv))/np.abs(dv); lw=.7*sc_+.5; s.add(np.array([150,170,178.]),on*np.maximum(1-ss(lw,lw+1.2,gu),1-ss(lw,lw+1.2,gv))*.38)
    th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-cx)/farw)<=1)
    beam(s,W*(.08 if tall else .335),-20,cx-.44*pr,py-.26*pr,pr*.034)
    back=[p for p in pcs if p[1]=='black']; front=[p for p in pcs if p[1]!='black']; s.pil()
    for p,c,X,Y,z in back: s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    im=np.asarray(s.p.convert('RGB')).astype(float); t,q,a=fan(x,y,cx+.13*pr,py+.52*pr,pr*.20,cx+W*(.085 if tall else .07),near,W*(.46 if tall else .36)); c=col(t,q*1.5)
    lum=im.mean(2)/255; air=y<hor; al=np.where(air,a*.70,a*.62); g=np.where(air,1.,.60+1.05*lum); im=im*(1-al[...,None]*.76)+c*(al*g)[...,None]*1.10
    gl=nd.gaussian_filter(np.where(air,a,a*.5),W*.03)*.15; im=im+col(t,q+.6)*gl[...,None]
    s.im=im; fr=ed[...,None]*1.; ce=col((x-cx-W*.085)/(W*.92)+.5,1.); s.im=s.im*(1-fr)+(np.array([60,74,82.])*.78+ce*.20)*fr; s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80); s.add(np.array([170,186,196.]),(np.abs(y-near)<1.6)*(np.abs((x-cx)/farw)<=1)*.7)
    s.pil(); crystal(s,cx,py,pr); before=np.asarray(s.p).astype(float)[...,:3]
    for p,c_,X,Y,z in front: s.place('marble',p,c_,X*W,Y*H,z,refl=.22)
    aft=np.asarray(s.p).astype(float)[...,:3]; mk=nd.gaussian_filter((np.abs(aft-before).max(2)>14).astype(float),1.2)*(y<near+2); lum=aft.mean(2)/255
    k=(a*mk*.40*ss(.15,.8,lum))[...,None]; aft=aft*(1-k)+(aft*.50+c*.60)*k; s.p=Image.fromarray(aft.clip(0,255).astype('uint8')).convert('RGBA'); return s
def tall(): save(scene3(1080,2160,1,TALL),'loading_light_tall')
def wide(): save(scene3(1920,1080,0,WIDE),'loading_light_wide')
def icon():
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(y-420)/640)))[...,None]
    beam(s,150,-20,512-.44*368,412-.26*368,13); ang=np.degrees(np.arctan2(x-540,np.maximum(y-330,1e-3))); t=(ang+62)/116; q=np.hypot(x-540,y-330)/760; m=ss(-.02,.22,t)*ss(-.02,.05,1-t)*(y>330)*np.clip(1.08-.42*q,0,1); c=col(t,q*1.4+.15); s.im=s.im*(1-m[...,None]*.88)+c*m[...,None]*.97
    s.pil(); crystal(s,512,412,368); q=piece('marble','N','white'); q=q.crop(q.getchannel('A').getbbox()); H=800; q=q.resize((round(q.width*H/q.height),H),Image.LANCZOS); o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(512-q.width/2-6),190))
    e=Image.new('RGBA',(N,N),(4,8,10,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o); im=s.p.convert('RGB')
    for z in(1024,512,192,64): im.resize((z,z),Image.LANCZOS).save(R+f'screens/app_icon_light_{z}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save(R+'title/logo-mark-light.png')
def bar():   # steel fill with a cool glint, same size as the dark fill
    f=Image.open(R+'buttons/loading_bar_dark_fill.png').convert('RGBA'); a=np.asarray(f).astype(float); h,w=a.shape[:2]; yy,xx=np.mgrid[0:h,0:w]; ys=np.nonzero(a[...,3].max(1)>10)[0]; v=(yy-ys[0])/(ys[-1]-ys[0]); u=xx/w
    st=np.where(v<.48,.97-.22*v/.48,.62+.24*(v-.48)/.52); c=st[...,None]*np.array([232,240,250.]); g=np.array([96,132,250.])*(1-u)[...,None]+np.array([124,92,232.])*u[...,None]; q=(.20+.34*ss(.2,1,u))[...,None]; c=c*(1-q)+g*st[...,None]*1.15*q; sh=np.exp(-((u-v*.03-.30)/.035)**2)*.35+np.exp(-((u-v*.03-.72)/.05)**2)*.28; c=c+(255-c)*sh[...,None]
    Image.fromarray(np.dstack([c.clip(0,255),a[...,3]]).astype('uint8')).save(R+'buttons/loading_bar_steel_fill.png')
def show():
    import preview as p; h,w=1500,750; o=Image.new('RGB',(w*2+490,h),(255,255,255)); A=p.comp('loading_v2_tall','title-v2-bright-steel',0,dark=True); B=p.comp('loading_light_tall','title-v2-bright-steel',0,dark=True,fill='loading_bar_steel_fill')
    o.paste(A.resize((w,h),Image.LANCZOS),(0,0)); o.paste(B.resize((w,h),Image.LANCZOS),(w+30,0)); X=w*2+60
    def rnd(i,z): i=i.resize((z,z),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(z*4,z*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,z*4,z*4),z*4*.215,fill=255); i.putalpha(m.resize((z,z),Image.LANCZOS)); return i
    y=40
    for f in('app_icon_v2_1024','app_icon_light_1024'):
        im=Image.open(R+f'screens/{f}.png')
        for z,X2,Y in((380,X+10,y),(180,X+10,y+400),(64,X+215,y+400)): q=rnd(im,z); o.paste(q,(X2,Y),q)
        y+=730
    o.save(R+'title/rainbow-as-light-comparison.png',optimize=True); C=p.comp('loading_light_wide','title-v2-bright-steel',0,dark=True,fill='loading_bar_steel_fill'); C.save(R+'title/rainbow-as-light-wide.png',optimize=True); q=Image.new('RGB',(o.width,o.height+870),(0,0,0)); q.paste(o,(0,0)); q.paste(C.resize((1530,861),Image.LANCZOS),(0,1505)); q.save('/home/user/pc/t.png')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
