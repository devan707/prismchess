# glass.py kind(prism|crystal|glass) id... : see-through white and black pieces built from the Emerald pictures, no credits
import sys,os,math,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
CUTX=0.; GRT=(.50,.66)
kind,ids=(sys.argv[1],sys.argv[2:]) if __name__=="__main__" else ("prism",[])
PAL=np.array([(255,120,120),(255,176,92),(255,226,110),(120,222,150),(96,196,250),(140,140,250),(226,130,240),(255,120,170)],float)/255
DEEPP=np.array([(196,18,44),(236,92,14),(238,186,16),(24,160,82),(12,126,214),(48,60,206),(132,34,190)],float)/255
def rainbow(t):
    if kind=='deep':
        t=np.clip(t,0,.9999)*6; i=np.floor(t).astype(int); f=(t-i)[...,None]; return DEEPP[i]*(1-f)+DEEPP[i+1]*f
    t=(t%1)*(len(PAL)-1); i=np.floor(t).astype(int).clip(0,len(PAL)-2); f=(t-i)[...,None]; f=f*f*(3-2*f)
    return PAL[i]*(1-f)+PAL[i+1]*f
def ok(L,C,h):
    a,b=C*math.cos(math.radians(h)),C*math.sin(math.radians(h)); l,m,s=(L+.3963377774*a+.2158037573*b)**3,(L-.1055613458*a-.0638541728*b)**3,(L-.0894841775*a-1.2914855480*b)**3
    r=np.array([4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s]).clip(0,1); return np.where(r<=.0031308,12.92*r,1.055*r**(1/2.4)-.055)*255
AURA=[(.04,ok(.78,.165,18)),(.27,ok(.87,.145,72)),(.50,ok(.87,.145,158)),(.74,ok(.77,.155,255)),(.98,ok(.78,.17,318))]
def cld(h,w,sc,seed): r=np.random.default_rng(seed); z=nd.zoom(r.normal(size=(int(h/sc)+4,int(w/sc)+4)),sc,order=3)[:h,:w]; return z/(z.std()+1e-6)
def haze(t,milk):
    """blended pastel: the five aura colours melt into each other, milk adds frosted white"""
    c=0; W=0
    for k,v in AURA: g=np.exp(-((t-k)/.155)**2)+1e-6; c=c+v*g[...,None]; W=W+g
    c=c/W[...,None]; return c*(1-milk[...,None])+np.array([238,240,248.])*milk[...,None]
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def layers(pid):
    im=Image.open(f'/home/user/pc/{pid}_white.png').convert('RGBA'); a=np.asarray(im).astype(float)
    A=a[...,3]/255; rgb=a[...,:3]
    P=np.array([(255,247,230),(4,48,36),(214,164,56)],float).T
    M=np.vstack([P,np.full((1,3),255.)]); v=np.concatenate([rgb,np.full(A.shape+(1,),255.)],2)
    w=np.clip(v@np.linalg.pinv(M).T,0,1); w/=w.sum(2,keepdims=True)+1e-6
    return A,w[...,0],w[...,1],w[...,2]
SRC=dict(K='K_a.webp',Q='Q_a.webp',R='R_fixed.png',B='B_a.webp',N='N_a.webp',L='L_a.webp',A='A_a.webp',J='J_a.webp',Z='Z_a.webp',W='W_a.webp',E='E_a.webp',V='V_a.webp',TR='TR_a.webp')
SRC.update(W2='W2_a.webp',Z2='Z2_a.webp',TR2='TR2_a.webp',A2='A2_a.webp',A3='A3_hand.png')   # SRC['W2']
SRC['HERO']='hero_wizard.png'; SRC['HEROP']='hero_wizard_palm.png'; SRC['HEROQ']='hero_wizard_palm2.png'; SRC['HEROI']='hero_wizard_icon.png'
for _l in open('/home/user/pc/extra.txt'): _k,_v=_l.split(); SRC[_k]=_v
def layers_hi(pid,F):
    # from the original drawing: enlarge the colour map smoothly, then re-cut crisp edges
    im=Image.open('/mnt/project-files/ludo-prism-chess/raw/'+SRC[pid]).convert('RGBA'); a=np.asarray(im).astype(float); A=np.where(a[...,3]<60,0,a[...,3])/255
    lb,n=nd.label(A>.2); sz=nd.sum(A>.2,lb,range(1,n+1)); A=A*np.isin(lb,[i+1 for i,z in enumerate(sz) if z>.02*max(sz)]); ys,xs=np.nonzero(A>.3); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]; A=A[ys.min():ys.max()+1,xs.min():xs.max()+1]
    P=np.array([(255,246,226),(0,60,42),(201,160,72)],float).T; M=np.vstack([P,np.full((1,3),255.)]); v=np.concatenate([a[...,:3],np.full(A.shape+(1,),255.)],2)
    w=np.clip(v@np.linalg.pinv(M).T,0,1); w/=w.sum(2,keepdims=True)+1e-6; w=np.where(A[...,None]>.3,w,np.array([0,1.,0]))
    hf={'Q':.98,'B':.92,'N':.92,'R':.80,'P':.76,'X':.96}.get(pid,1); T=int(488*F); k=min(T/w.shape[1]*(2 if pid=='J' else 1),T*hf/w.shape[0]); sh=(round(w.shape[0]*k),round(w.shape[1]*k)); pad=int(16*F)
    up=lambda c:np.pad(nd.gaussian_filter(np.asarray(Image.fromarray(c.astype(np.float32),'F').resize((sh[1],sh[0]),Image.BICUBIC)),max(.6,k*.75)),pad)
    A=ss(.42,.58,up(A)); W=[up(w[...,i]) for i in range(3)]; gr=ss(GRT[0],GRT[1],W[1]); go=ss(.40,.56,W[2])*(1-gr)
    gr=np.where(A<.5,1,np.maximum(gr,1-A)); go=go*A; cut=5.5*F if pid not in('J','A','Z','L','TR') else 1.2*F
    if pid[:4]=='HERO': cut=.2*F
    cut+=CUTX*F*(1 if pid not in('J','A','Z','L','TR') else .55)
    o=ss(cut-.8,cut+.8,nd.distance_transform_edt(A>.5)); A=o   # trim the outside so the big version has a slimmer outline
    # leave 6% room under the piece the same way the 512 files do
    return np.maximum(o,A),1-gr-go,gr,go
def make(pid,side,F=1):
    if pid=='Y': return None
    A,iv,gr,go=layers(pid) if F==1 else layers_hi(pid,F); h,w=A.shape; yy,xx=np.mgrid[0:h,0:w].astype(float)
    line=ss(.35,.75,gr); body=A*(1-line); gold=ss(.4,.8,go)*(1-line)
    inside=(body>.5); d=nd.distance_transform_edt(inside)
    dA=nd.distance_transform_edt(A>.5)
    R=26.*F; H=np.sqrt(np.clip(1-(1-np.clip(d/R,0,1))**2,0,1))*R; H=nd.gaussian_filter(H,2.2*F)
    ys=np.nonzero(A.max(1)>.3)[0]; y0,y1=ys[0],ys[-1]; xs=np.nonzero(A.max(0)>.3)[0]; x0,x1=xs[0],xs[-1]
    if kind=='crystal':
        # cut-gem facets: random cells, each one flat tone
        rng=np.random.default_rng(abs(hash(pid))%9999 if False else sum(map(ord,pid)))
        n=int(inside.sum()/1500/F/F)+12; pts=np.argwhere(inside)[rng.choice(inside.sum(),n)].astype(float)
        from scipy.spatial import cKDTree
        dd,ii=cKDTree(pts).query(np.stack([yy.ravel(),xx.ravel()],1),k=2); cell=ii[:,0].reshape(h,w); seam=(dd[:,1]-dd[:,0]).reshape(h,w)
        gy0,gx0=np.gradient(nd.gaussian_filter(H,6*F)); lab=cell+1
        tone=nd.mean(-(gx0+gy0)*.9,lab,np.arange(1,n+1))+rng.uniform(-.55,.55,n); facet=tone[cell]
        seam=1-ss(.6*F,2.6*F,seam)
    gy,gx=np.gradient(H); nz=1/np.sqrt(1+gx*gx+gy*gy); nx,ny=-gx*nz,-gy*nz
    L=np.array([-.55,-.65,.52]); dif=nx*L[0]+ny*L[1]+nz*L[2]; spec=np.clip(dif,0,1)**22
    edge=1-ss(0,R*.85,d)           # 1 at the rim of each clear area
    back=np.clip(-(nx*L[0]+ny*L[1]),0,1)  # light gathering on the far side
    t=((xx-x0)*.55+(yy-y0)*.85)/((x1-x0)*.55+(y1-y0)*.85+1e-6)
    t=t+.10*nx+.10*ny
    white=side=='white'; sd=sum(map(ord,pid))
    if kind=='prism':
        # version 3: hazy pastel seen through frosted glass; the colours drift like a cloud and never line up in bands
        n1=cld(h,w,150*F,sd); n2=cld(h,w,60*F,sd+1); gr=nd.gaussian_filter(np.random.default_rng(sd+2).normal(size=(h,w)),.9*F); gr/=gr.std()
        rb=haze(np.clip(t,0,1)*.62+.19+.17*n1+.05*n2,np.clip(.34+.13*cld(h,w,190*F,sd+3),.12,.7))/255
        if white: col=.50*np.array([.95,.965,.99])+.50*rb; col=col*(1.0-.16*edge*np.clip(.4+nx*.5+ny*.6,0,1))[...,None]+.010*gr[...,None]; al=.95+.03*edge
        else: col=np.array([.070,.082,.105])+rb*(.045+.10*np.clip(n2*.4+.4,0,1)+.24*back+.07*edge)[...,None]+.006*gr[...,None]; al=.95+.03*edge
        acc=(.30*np.ones(3)+.62*rb) if white else rb*.62
    elif kind=='deep':   # hard, saturated prism: steel-clear against black, colour only where light bends
        n1=cld(h,w,130*F,sd+7); rb=haze(np.clip((xx-x0)/(x1-x0+1),0,1)*.75+.12+.13*n1,np.clip(.10+.08*cld(h,w,150*F,sd+9),0,.4))/255; rb=np.clip(rb.mean(2,keepdims=True)+(rb-rb.mean(2,keepdims=True))*1.35,0,1)*(.93 if white else .85); bend=np.exp(-((d-11*F)/(8.5*F))**2)*np.clip(.25+(nx*.75+ny*.75),0,1)**.9; core=np.exp(-((d-9*F)/(2.0*F))**2)*np.clip((nx+ny)*.8,0,1)
        sh=np.clip(.5-.5*(nx*.6+ny*.8),0,1)
        if white: col=(np.array([.80,.86,.92])*(.72+.34*sh)[...,None]); al=.95-.10*(1-edge)
        else: col=np.array([.055,.065,.085])+np.array([.20,.23,.27])*(sh*edge)[...,None]; al=.95-.05*(1-edge)
        q=np.clip(bend*(1.15 if white else 1.25),0,1)[...,None]; col=col*(1-q)+rb*q; col=col+(1-col)*(core*.22)[...,None]; acc=rb*(.95 if white else .62)
    elif kind=='statue':  # carved white marble for big scenes: thin soft lines, deep round shading, rich veins
        def nz_(sc,seed):
            q=np.random.default_rng(seed).normal(size=(int(h/sc)+4,int(w/sc)+4)); z=nd.zoom(q,sc,order=3)[:h,:w]; return z/(z.std()+1e-6)
        sd=sum(map(ord,pid[:4]))*31+5; Ab=A>.5; dB=nd.distance_transform_edt(Ab); Rb=46.*F; Hb=np.sqrt(np.clip(1-(1-np.clip(dB/Rb,0,1))**2,0,1))*Rb; Hb=nd.gaussian_filter(Hb,4*F); Hs=nd.gaussian_filter(np.where(line>.5,0.,1.)*Ab,3.2*F)*13*F; gy2,gx2=np.gradient(Hb*.95+Hs+H*.35); nz2=1/np.sqrt(1+gx2**2+gy2**2); n1,n2=-gx2*nz2,-gy2*nz2
        Lk=np.array([-.50,-.62,.60]); dfu=np.clip(n1*Lk[0]+n2*Lk[1]+nz2*Lk[2],0,1); rim2=np.clip(n1*.75+n2*.25,0,1)**2.2*(1-nz2)*1.3; ao=1-.34*np.exp(-(dB/(6*F))**2)-.22*nd.gaussian_filter((line>.5)*Ab*1.,3.5*F); fall=1-.20*ss(.35,1.,(yy-y0)/(y1-y0))
        n0=nz_(105*F,sd)+.5*nz_(40*F,sd+1)+.25*nz_(15*F,sd+2); wv=.30*n0+(xx*.62+yy*.95)/(88*F); ph=np.abs(((wv)%1)-.5)*2; tk=np.clip(nz_(60*F,sd+3)*.5+.5,0,1); vein=np.exp(-(ph/(.020+.090*tk))**2)*np.clip(nz_(90*F,sd+4)*.6+.62,0,1); w2=.26*nz_(60*F,sd+7)+(xx*.9-yy*.62)/(76*F); v2=np.exp(-((np.abs((w2%1)-.5)*2)/.035)**2)*np.clip(nz_(70*F,sd+8)*.5+.2,0,1); cl=np.clip(n0*.5+.5,0,1)
        if white: base=np.array([1.,.995,.985])*(1-.06*cl)[...,None]; q=np.clip(vein*.62+v2*.40,0,.8)[...,None]; base=base*(1-q)+np.array([.47,.50,.56])*q
        else: base=np.array([.085,.09,.105])*(1+.5*cl)[...,None]; q=np.clip(vein*.60+v2*.4,0,.8)[...,None]; base=base*(1-q)+np.array([.62,.60,.56])*q
        lum=((.60+.60*dfu) if white else (.30+.86*dfu))*ao*fall; col=base*lum[...,None]*np.array([1.,1.,1.])+(np.array([.60,.68,.86])*rim2[...,None]*(.30 if white else .20)); sp=np.clip(n1*-.42+n2*-.55+nz2*.72,0,1)**38; col=col+(1-col)*(sp*(.55 if white else .42))[...,None]
        al=np.ones((h,w)); acc=base*lum[...,None]*np.array([.80,.82,.87]) if white else base*lum[...,None]+np.array([.20,.16,.09])*lum[...,None]
    elif kind=='marble':  # polished marble: soft round light, quiet veins that vanish at small size
        rng=np.random.default_rng(sum(map(ord,pid))+11)
        def nz_(sc,seed):
            r=np.random.default_rng(seed); q=r.normal(size=(int(h/sc)+3,int(w/sc)+3)); z=nd.zoom(q,sc,order=3)[:h,:w]; return z/ (z.std()+1e-6)
        sd=int(rng.integers(1e6)); n0=nz_(120*F,sd)+.45*nz_(46*F,sd+1)+.20*nz_(19*F,sd+2); wv=.8*n0+(xx*.62+yy)/(92*F); ph=np.abs(((wv)%1)-.5)*2; thick=.5+.5*np.clip(nz_(70*F,sd+3)*.6+.4,0,1)
        vein=np.exp(-(ph/(.050*thick+.012))**2)*np.clip(nz_(84*F,sd+4)*.55+.55,0,1); cloud=np.clip(n0*.5+.5,0,1)
        lit=np.clip(-(nx*.6+ny*.8),0,1); drk=np.clip(nx*.55+ny*.8,0,1)
        if white: v=.955-.045*cloud+.05*lit-.26*drk; col=v[...,None]*np.array([1.0,.995,.985]); q=(vein*(.36 if F==1 else .58))[...,None]; col=col*(1-q)+np.array([.56,.59,.64])*q
        else: v=.060+.030*cloud+.17*lit-.02*drk; col=v[...,None]*np.array([1.,1.,1.06]); q=(vein*.50)[...,None]; col=col*(1-q)+np.array([.70,.60,.40])*q
        al=np.ones((h,w)); acc=(np.array([.66,.70,.76])*(1+.2*lit-.2*drk)[...,None]) if white else (np.array([.72,.57,.30])*(1+.25*lit-.25*drk)[...,None])
    elif kind=='steel':  # stone and steel, version 2: near-white steel against black stone, big cuts, made to read at 39 px
        rng=np.random.default_rng(sum(map(ord,pid))); n=int(inside.sum()/5200/F/F)+6; pts=np.argwhere(inside)[rng.choice(inside.sum(),n)].astype(float)
        from scipy.spatial import cKDTree
        dd,ii=cKDTree(pts).query(np.stack([yy.ravel(),xx.ravel()],1),k=2); cell=ii[:,0].reshape(h,w); sm=(1-ss(.5*F,2.2*F,(dd[:,1]-dd[:,0]).reshape(h,w)))*ss(6*F,12*F,d); f=rng.uniform(-1,1,n)[cell]
        lit=np.clip(-(nx*.6+ny*.8),0,1); drk=np.clip(nx*.6+ny*.8,0,1)
        if white: v=.90+.055*f+.10*lit-.34*drk; col=v[...,None]*np.array([.975,.99,1.02]); col=col+(1-col)*(sm*.6)[...,None]
        else: v=.085+.030*f+.16*lit-.03*drk; col=v[...,None]*np.array([.92,1.,1.10]); col=col+(sm*.10)[...,None]
        al=np.ones((h,w)); acc=(np.array([.56,.64,.72])*(1+.25*lit-.2*drk)[...,None]) if white else (np.array([.34,.42,.50])*(1+.5*lit)[...,None])
    elif kind=='crystal':
        cold=np.array([.80,.92,1.]); vio=np.array([.86,.82,1.])
        f=np.clip(.5+facet*.55,0,1)[...,None]
        if white: col=(1-f)*(.62*cold+.10*vio)+f*np.array([1,1,1.]); col=.25+.75*col; col=col+seam[...,None]*(1-col)*.85; al=.88+.10*np.abs(f[...,0]-.5)*2
        else: col=(1-f)*np.array([.07,.07,.16])+f*np.array([.30,.26,.52]); col=col+seam[...,None]*np.array([.42,.45,.70])*.8; al=.86+.1*f[...,0]
        acc=np.array([.62,.80,1.]) if white else np.array([.42,.34,.82])
    else:
        rim_=np.exp(-((d-2.5*F)/(4.5*F))**2)                          # dark band just inside the edge, like thick glass
        band=ss(-1,1,0)*0+np.exp(-((((xx-x0)*.80+(yy-y0)*.62)/((x1-x0)*.80+(y1-y0)*.62+1e-6)-.36)/.050)**2)+.55*np.exp(-((((xx-x0)*.80+(yy-y0)*.62)/((x1-x0)*.80+(y1-y0)*.62+1e-6)-.475)/.018)**2)
        lens=ss(2*F,R*.95,d)                                       # middle is clearest
        caus=np.clip(nx*.55+ny*.75,0,1)**1.4*(1-rim_*.4)            # light gathered at the lower right, as if bent through the piece
        if white:
            col=np.array([.95,1.,1.])*np.ones((h,w,1)); col=col*(1-rim_[...,None]*np.array([.62,.40,.34])); al=.84-.26*lens+.14*rim_
            inn=np.exp(-((d-13*F)/(4.2*F))**2); col=col+(1-col)*(inn*.9)[...,None]; al=np.maximum(al,inn*.95)
            col=col+(1-col)*(band*lens)[...,None]*.98; al=np.maximum(al,np.clip(band,0,1)*.92*ss(1*F,9*F,d)); col=col+(np.array([1,1,.97])-col)*(caus*.85)[...,None]; al=np.maximum(al,caus*.95)
        else:
            col=np.array([.11,.13,.18])+caus[...,None]*np.array([.30,.42,.50]); al=.80-.10*lens+.16*rim_; col=col*(1-.5*rim_[...,None])
            col=col+(np.array([.72,.86,.95])-col)*(band*lens)[...,None]*.42
        acc=np.array([.60,.88,.92]) if white else np.array([.30,.55,.62])
    col=np.broadcast_to(col,(h,w,3)).copy(); al=np.broadcast_to(al,(h,w)).copy()
    acc=np.broadcast_to(acc,(h,w,3))
    ga=gold[...,None]; col=col*(1-ga*.75)+acc*ga*.75; al=np.maximum(al,gold*.86)
    # shine: rim light top left, soft window highlight
    s=np.clip(spec*1.25,0,1)*(1 if white else .85)*(0 if kind=='statue' else 1); col=col+(1-col)*s[...,None]; al=np.maximum(al,s*.97)
    b2=back*(.35 if white else .15)*(0 if kind=='statue' else 1); col=col+(1-col)*b2[...,None]
    # lines
    if white: lc=np.array([.17,.15,.30]) if kind!='glass' else np.array([.10,.24,.30])
    else: lc=np.array([.93,.90,1.]) if kind!='glass' else np.array([.80,.93,.96])
    if kind=='deep': lc=np.array([.035,.045,.065]) if white else np.array([.74,.81,.88])
    if kind=='statue': lc=np.array([.30,.32,.37] if os.environ.get('SOFT') else [.035,.04,.055]) if white else np.array([.80,.81,.84])   # clear black line round and inside the white pieces
    if kind=='marble': lc=np.array([.07,.08,.11]) if white else np.array([.90,.88,.84])
    if kind=='steel': lc=np.array([.045,.06,.08]) if white else np.array([.80,.87,.93])
    if kind=='prism': lc=np.array([.045,.055,.075]) if white else .62*np.array([.84,.88,.93])+.38*rb
    la=line*A
    al=np.where(A>0,al,0)*A
    if not white:   # outer half of the outline stays dark, so the dark side never reads as light
        o2=(1-ss(4.5*F,6.5*F,dA))[...,None]; lc=np.broadcast_to(lc,(h,w,3))*(1-o2)+np.array([.08,.06,.14])*o2
    out=col*(1-line[...,None])+lc*line[...,None]; oa=al*(1-line)+la*.96
    img=np.dstack([np.clip(out,0,1),np.clip(oa,0,1)]); i=Image.fromarray((img*255).round().astype('uint8'))
    if not white and kind!='statue':   # dark edge so light lines hold on light squares
        m=i.getchannel('A').point(lambda v:255 if v>90 else v).filter(ImageFilter.MaxFilter(int(10*F)//2*2+1 if F==1 else 9)).filter(ImageFilter.GaussianBlur(1))
        hole=Image.fromarray(((A>.5)*255).astype('uint8')).filter(ImageFilter.MinFilter(5)); m=Image.composite(Image.new('L',m.size,0),m,hole)
        o=Image.new('RGBA',i.size,(20,16,34,255)); o.putalpha(m); o.alpha_composite(i); i=o
    if kind=='crystal':  # a few sparkles
        a=np.asarray(i).astype(float)/255; rng=np.random.default_rng(len(pid)*7+sum(map(ord,pid))); p=np.argwhere(d>9)
        for cy,cx in p[rng.choice(len(p),3,replace=False)]:
            r=np.hypot(yy-cy,xx-cx); st=np.exp(-np.abs(yy-cy)/1.6-np.abs(xx-cx)/9)+np.exp(-np.abs(xx-cx)/1.6-np.abs(yy-cy)/9)+np.exp(-r/3); st=np.clip(st*1.3,0,1)*(A>.5)
            a[...,:3]+= (1-a[...,:3])*st[...,None]; a[...,3]=np.maximum(a[...,3],st)
        i=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8'))
    return i
if __name__=='__main__' and '--hi' in ids:
    if kind=='statue': CUTX=1.5; GRT=(.52,.68)
    ids.remove('--hi'); OUT_=kind+('soft' if os.environ.get('SOFT') else ''); os.makedirs(f'/home/user/pc/{OUT_}_hi',exist_ok=True)
    for p in ids:
        for s in('white','black'): make(p,s,float(os.environ.get('F',2))).save(f'/home/user/pc/{OUT_}_hi/{p}_{s}.png')
    sys.exit()
if __name__=="__main__": os.makedirs(f"/home/user/pc/{kind}",exist_ok=True)
for p in ids:
    for s in('white','black'):
        i=make(p,s)
        if i: i.save(f'/home/user/pc/{kind}/{p}_{s}.png')
