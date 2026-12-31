# logo.py : hand-made "Prism Chess" lettering. Every letter is drawn here point by point, no font.
import sys,os,math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
import glass
from glass import ss,rainbow,nd
O='/mnt/project-files/ludo-prism-chess/title/'; os.makedirs(O,exist_ok=True)
CUT={ # angular gem letters, 100 high: (width, [add polygons], [cut polygons], [facet lines])
'P':(72,[[(0,0),(50,0),(72,20),(72,46),(52,66),(28,66),(28,92),(20,100),(0,100)]],[[(28,23),(41,23),(47,29),(47,37),(41,43),(28,43)]],[]),
'R':(79,[[(0,0),(50,0),(72,20),(72,43),(59,57),(79,100),(50,100),(35,66),(28,66),(28,92),(20,100),(0,100)]],[[(28,23),(41,23),(47,29),(47,37),(41,43),(28,43)]],[]),
'I':(42,[[(21,-26),(42,4),(42,92),(21,112),(0,92),(0,4)]],[],[[(21,-26),(21,14)],[(0,4),(21,14),(42,4)],[(21,14),(21,84)],[(0,92),(21,84),(42,92)],[(21,84),(21,112)]]),
'S':(70,[[(20,0),(60,0),(68,8),(68,24),(33,24),(27,29),(27,34),(33,39),(51,39),(70,57),(70,80),(50,100),(10,100),(2,92),(2,76),(37,76),(43,71),(43,66),(37,61),(19,61),(0,43),(0,20)]],[],[]),
'M':(100,[[(0,100),(0,8),(8,0),(27,0),(50,40),(73,0),(92,0),(100,8),(100,100),(73,100),(73,50),(57,78),(43,78),(27,50),(27,100)]],[],[]),
'C':(70,[[(20,0),(50,0),(70,20),(70,35),(44,35),(44,29),(39,24),(33,24),(27,30),(27,70),(33,76),(39,76),(44,71),(44,65),(70,65),(70,80),(50,100),(20,100),(0,80),(0,20)]],[],[]),
'H':(82,[[(2,100),(2,16),(-4,10),(-4,-14),(5,-14),(5,-5),(12,-5),(12,-14),(22,-14),(22,-5),(29,-5),(29,-14),(38,-14),(38,10),(32,16),(32,40),(50,40),(50,16),(44,10),(44,-14),(53,-14),(53,-5),(60,-5),(60,-14),(70,-14),(70,-5),(77,-5),(77,-14),(86,-14),(86,10),(80,16),(80,100),(50,100),(50,66),(46,62),(36,62),(32,66),(32,100)]],[],[[(2,18),(32,18)],[(50,18),(80,18)]]),
'E':(62,[[(8,0),(62,0),(54,24),(28,24),(28,38),(52,38),(46,61),(28,61),(28,76),(62,76),(62,92),(54,100),(8,100),(0,92),(0,8)]],[],[]),
}
def arc(cx,cy,rx,ry,a0,a1,n=40): return [(cx+rx*math.cos(math.radians(a0+(a1-a0)*i/n)),cy+ry*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
SOFT={ # rounded letters as pen strokes, x-height 30..100
'p':(74,[[(14,34),(14,134)],arc(40,66,26,28,180,540)]),
'r':(56,[[(14,34),(14,98)],arc(40,64,26,28,180,292)]),
'i':(28,[[(14,36),(14,98)]]),
's':(66,[arc(33,49,18,14,-28,-200)+arc(33,81,19,16,-80,150)]),
'm':(112,[[(14,34),(14,98)],arc(35,60,21,24,180,360)+[(56,98)],arc(77,60,21,24,180,360)+[(98,98)]]),
'c':(68,[arc(38,66,25,30,-48,-312)]),
'h':(76,[[(14,-2),(14,98)],arc(38,64,24,28,180,360)+[(62,98)]]),
'e':(72,[[(16,67),(60,67)],arc(38,66,25,30,2,-306)]),
}
def canvas(w,h): return Image.new('L',(int(w),int(h)),0)
def cutword(word,k,gap=9,rot=None):
    """returns mask, facet-line mask"""
    pad=40; W=sum(CUT[c][0] for c in word)+gap*(len(word)-1); w,h=int((W+2*pad)*k),int((100+2*pad)*k); m=canvas(w,h); l=canvas(w,h); d=ImageDraw.Draw(m); dl=ImageDraw.Draw(l); x=pad
    for i,c in enumerate(word):
        cw,ad,su,ln=CUT[c]; f=lambda p:[((x+a)*k,(pad+b)*k) for a,b in p]
        for p in ad: d.polygon(f(p),fill=255)
        for p in su: d.polygon(f(p),fill=0)
        for p in ln: dl.line(f(p),fill=255,width=int(2.6*k))
        x+=cw+gap
    return m,l
def softword(word,k,pen=25,gap=9,bounce=0):
    pad=48; W=sum(SOFT[c][0] for c in word)+gap*(len(word)-1); m=canvas((W+2*pad)*k,(140+2*pad)*k); d=ImageDraw.Draw(m); x=pad; pos=[]
    for i,c in enumerate(word):
        cw,st=SOFT[c]; dy=(-bounce if i%2 else bounce); pos.append(((x)*k,(pad+dy)*k))
        for p in st:
            q=[((x+a)*k,(pad+dy+b)*k) for a,b in p]; r=pen*k/2
            for (x0,y0),(x1,y1) in zip(q,q[1:]):
                n=max(1,int(math.hypot(x1-x0,y1-y0)/(r*.12)))
                for t in range(n+1): X,Y=x0+(x1-x0)*t/n,y0+(y1-y0)*t/n; d.ellipse((X-r,Y-r,X+r,Y+r),fill=255)
        x+=cw+gap
    return m,pos
def render(m,l=None,F=2.,edge=9,style='prism',side='white',bevel=1.,facets=False,seed=5):
    """glass shading shared with the pieces; dark indigo outline, then a thin light rim so it holds on any background"""
    M=nd.gaussian_filter(np.asarray(m).astype(float)/255,1.2); M=ss(.35,.65,M); ln=ss(.35,.65,nd.gaussian_filter(np.asarray(l).astype(float)/255,1.)) if l is not None else np.zeros_like(M)
    dist=nd.distance_transform_edt(M<.5); A=np.maximum(M,1-ss(edge*F-1,edge*F+1,dist)); gr=np.maximum(1-M,ln*M*.0); iv=M; go=np.zeros_like(M)
    old=glass.layers_hi; ok=glass.kind; glass.layers_hi=lambda p,f:(A,iv,gr,go); glass.kind=style; i=glass.make('LOGO',side,F*bevel); glass.layers_hi=old; glass.kind=ok
    a=np.asarray(i).astype(float)/255
    if facets:
        rng=np.random.default_rng(seed); h,w=M.shape; from scipy.spatial import cKDTree
        ins=np.argwhere(M>.5); n=int(len(ins)/(900*F*F))+20; pts=ins[rng.choice(len(ins),n)].astype(float); yy,xx=np.mgrid[0:h,0:w]; dd,ii=cKDTree(pts).query(np.stack([yy.ravel(),xx.ravel()],1),k=2); cell=ii[:,0].reshape(h,w); t=rng.uniform(-1,1,n)[cell]*M*(1-ss(0,1,1-M)); a[...,:3]=np.clip(a[...,:3]+(np.where(t[...,None]>0,1-a[...,:3],a[...,:3])*t[...,None]*np.where(t[...,None]>0,.55,.15)),0,1)
        sm=(1-ss(.5*F,1.8*F,(dd[:,1]-dd[:,0]).reshape(h,w)))*M; a[...,:3]+= (1-a[...,:3])*(sm*.55)[...,None]
    if l is not None: q=(ln*M)[...,None]; a[...,:3]=a[...,:3]*(1-q*.9)+np.array([1,1,1.])*q*.9
    a[...,3]=np.where(M>.5,np.maximum(a[...,3],.93),a[...,3])
    img=Image.fromarray((a.clip(0,1)*255).round().astype('uint8')); return img
def rim(img,F,w=3.2,col=(255,255,255),al=.92,glow=0):
    A=np.asarray(img.getchannel('A')).astype(float)/255; d=nd.distance_transform_edt(A<.5); r=(1-ss(w*F-1,w*F+1,d))*al
    o=np.dstack([np.full(A.shape+(3,),1.)*np.array(col)/255,r]); o=Image.fromarray((o*255).astype('uint8')); o.alpha_composite(img); return o
def paste(c,i,x,y): l=Image.new('RGBA',c.size,(0,0,0,0)); l.paste(i,(int(x),int(y))); c.alpha_composite(l)
def crop(i,p=10): b=i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); return i.crop((max(0,b[0]-p),max(0,b[1]-p),min(i.width,b[2]+p),min(i.height,b[3]+p)))
def fit(i,w=None,h=None): k=(w/i.width) if w else h/i.height; return i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
def star(c,x,y,r):
    k=3; n=int(r*2.6)+6; l=Image.new('RGBA',(n*k,n*k),(0,0,0,0)); m=n*k/2; ImageDraw.Draw(l).polygon([(m+(r if j%2==0 else r*.17)*k*math.cos(j*math.pi/4-math.pi/2),m+(r if j%2==0 else r*.17)*k*math.sin(j*math.pi/4-math.pi/2)) for j in range(8)],fill=(255,255,255,250)); l=l.resize((n,n),Image.LANCZOS); g=l.filter(ImageFilter.GaussianBlur(r*.2)); paste(c,g,x-n/2,y-n/2); paste(c,l,x-n/2,y-n/2)
def stack(a,b,over,W=2000,scale_b=1.):
    a=fit(a,W); b=fit(b,int(W*scale_b)); c=Image.new('RGBA',(W+80,a.height+b.height+80),(0,0,0,0)); paste(c,b,40+(W-b.width)/2,40+a.height-over); paste(c,a,40,40); return c
def cx(i,p=4): b=i.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); return i.crop((max(0,b[0]-p),0,min(i.width,b[2]+p),i.height))
def line(a,b,gap,dy=0):   # both words at the same scale, on one baseline
    a,b=cx(a),cx(b); c=Image.new('RGBA',(a.width+b.width+gap+80,max(a.height,b.height)+abs(dy)+80),(0,0,0,0)); paste(c,a,40,40+dy); paste(c,b,40+a.width+gap,40); return c
def out(name,s,l):
    for n,i in((name+'_stacked',crop(s)),(name+'_one-line',crop(l))):
        i=(s if (n.endswith('stacked') and 'NOCROP' in globals()) else i); i=fit(i,2000) if i.width>i.height else i; i.save(O+n+'.png',optimize=True); i.save(O+n+'.webp',quality=90,method=6); print(n,i.size,os.path.getsize(O+n+'.webp')//1024,'KB')
def v1():
    F=3; k=4.2; W=[]
    for w,s in(('PRISM',3),('CHESS',8)):
        m,l=cutword(w,k); i=render(m,l,F=2.6,edge=7,facets=True,seed=s); i=rim(i,2.6); W.append(i)
    s=stack(crop(W[0],4),crop(W[1],4),34,scale_b=.94); 
    for x,y,r in((.40,.03,58),(.93,.14,36),(.05,.60,40)): star(s,x*s.width,y*s.height,r)
    L=crop(line(W[0],W[1],46),20); star(L,.215*L.width,.12*L.height,44); star(L,.97*L.width,.24*L.height,30); out('title-1-cut-gem',s,L)
def v2():
    k=4.2; W=[]
    for w in('prism','chess'):
        m,pos=softword(w,k,bounce=4); F=2.6
        if w=='prism':
            x,y=pos[2]; d=ImageDraw.Draw(m); X=lambda a,b:(x+a*k,y+b*k); d.polygon([X(14,-34),X(38,2),X(14,22),X(-10,2)],fill=255); l=canvas(*m.size); dl=ImageDraw.Draw(l)
            for p in([X(-10,2),X(6,8),X(14,22)],[X(6,8),X(14,-34)],[X(6,8),X(22,8)],[X(22,8),X(14,-34)],[X(38,2),X(22,8),X(14,22)]): dl.line(p,fill=255,width=int(2.4*k))
        else:
            # knight's head grows out of the h
            x,y=pos[1]; A,iv,gr,go=glass.layers_hi('N',2.); h=int(A.shape[0]*.66); kn=((iv+go+ (gr*0))[:h]>.5); kk=(118*k)/h; q=Image.fromarray((kn*255).astype('uint8')).resize((int(kn.shape[1]*kk),int(h*kk)),Image.LANCZOS)
            l=canvas(*m.size); full=Image.fromarray(((A[:h]>.5)*255).astype('uint8')).resize(q.size,Image.LANCZOS); px,py=int(x+14*k-q.width*.56),int(y-100*k+14*k)
            bigger=canvas(m.width,m.height+int(70*k)); bigger.paste(m,(0,int(70*k))); m=bigger; l=canvas(*m.size); py+=int(70*k)
            hole=canvas(*m.size); hole.paste(full,(px,py)); keep=canvas(*m.size); keep.paste(q,(px,py)); a=np.asarray(m).copy(); H,Q=np.asarray(hole),np.asarray(keep); a=np.where(H>127,Q,a); m=Image.fromarray(a.astype('uint8'))
        i=render(m,l,F=F,edge=8,bevel=1.35); i=rim(i,F); W.append(i)
    s=Image.new('RGBA',(2100,2300),(0,0,0,0)); a=fit(crop(W[0],4),1900); b=fit(crop(W[1],4),1900); paste(s,a,60,40); paste(s,b,120,40+a.height-int(b.height*.41)); star(s,1.02*900,70,46); 
    L=line(W[0],W[1],34,int(70*k)); out('title-2-soft-glass',s,L)
def tile(ch,dark,N=420,seed=1):
    k=N/100; F=N/210; c=Image.new('RGBA',(N,N),(0,0,0,0)); m=canvas(N,N); d=ImageDraw.Draw(m); p=.035*N; r=.12*N; d.rounded_rectangle((p,p,N-p,N-p),r,fill=255)
    base=render(m,None,F=F*.9,edge=0.1,side='black' if dark else 'white',bevel=1.)
    a=np.asarray(base).astype(float)/255; yy,xx=np.mgrid[0:N,0:N]/N; M=np.asarray(m)/255.; q=np.where(yy<xx,np.where(yy<1-xx,.16,-.05),np.where(yy<1-xx,.05,-.12)); a[...,:3]=np.clip(a[...,:3]+q[...,None]*(.75 if dark else .8),0,1); a[...,3]=M; c=Image.fromarray((a*255).astype('uint8'))
    cw,ad,su,ln=CUT[ch]; z=.68*N/100 if ch not in 'IH' else .60*N/100; lm=canvas(N,N); d=ImageDraw.Draw(lm); ox=N/2-cw*z/2; oy=N/2-50*z+(.02*N if ch in 'IH' else 0); f=lambda pp:[(ox+a*z,oy+b*z) for a,b in pp]
    for pp in ad: d.polygon(f(pp),fill=255)
    for pp in su: d.polygon(f(pp),fill=0)
    ll=canvas(N,N); dl=ImageDraw.Draw(ll)
    for pp in ln: dl.line(f(pp),fill=255,width=int(2.6*z))
    L=render(lm,ll,F=F*.8,edge=6,side='white' if dark else 'black',bevel=.8); 
    if dark: L=rim(L,F*.8,1.2,(20,16,34),.0)
    c.alpha_composite(L); return c
def v3():
    N=420; g=10
    def board(rows):
        h=len(rows); w=max(map(len,rows)); B=Image.new('RGBA',(w*(N+g)+120,h*(N+g)+120),(0,0,0,0)); d=Image.new('L',B.size,0); ImageDraw.Draw(d).rounded_rectangle((44,44,B.width-44-g*0,B.height-44),64,fill=255); f=Image.new('RGBA',B.size,(43,38,76,255)); f.putalpha(d); B.alpha_composite(f)
        for y,r in enumerate(rows):
            for x,ch in enumerate(r): 
                t=tile(ch,(x+y)%2==1,N); paste(B,t,60+x*(N+g)-g/2+5,60+y*(N+g)-g/2+5)
        return rim(B,3,3)
    s=board(['PRISM','CHESS']); star(s,.415*s.width,.10*s.height,52); star(s,.95*s.width,.08*s.height,40)
    a,b=board(['PRISM']),board(['CHESS']); L=Image.new('RGBA',(a.width+b.width-30,a.height),(0,0,0,0)); paste(L,a,0,0); paste(L,b,a.width-30,0); out('title-3-board',s,L)
PAL=np.array([(255,96,120),(255,176,70),(250,236,110),(90,232,150),(80,190,255),(130,120,255),(220,110,245)],float)/255
def rbow(t): t=np.clip(t,0,.9999)*(len(PAL)-1); i=np.floor(t).astype(int); f=(t-i)[...,None]; return PAL[i]*(1-f)+PAL[i+1]*f
def stone(m,l=None,F=2.6,dark=1,seed=5,light=(-.50,-.74,.45),bev=15,lohi=None,rimw=5.2,sil=None,refr=1.,cell_=2900,cuts=1.):
    """near-black faceted stone: planar chisel cuts, steel rim, thin refracted colour on the edges turned away from the light. dark=1 black stone, dark=0 dark steel"""
    M=nd.gaussian_filter(np.asarray(m).astype(float)/255,1.); M=ss(.38,.62,M); h,w=M.shape; yy,xx=np.mgrid[0:h,0:w].astype(float)
    d=nd.distance_transform_edt(M>.5); g=nd.gaussian_filter(d,.8*F); gy,gx=np.gradient(g); n=np.hypot(gx,gy)+1e-6; nx,ny=-gx/n,-gy/n
    # snap the slope directions to 16 so every face is flat, like a cut stone
    a=np.round(np.arctan2(ny,nx)/(math.pi/8))*(math.pi/8); W_=bev*F; slope=ss(W_*1.02,W_*.96,d) if 0 else (d<W_).astype(float); slope=nd.gaussian_filter(slope,.5*F)
    L=np.array(light); L=L/np.linalg.norm(L); tilt=.80; face=(np.cos(a)*tilt*L[0]+np.sin(a)*tilt*L[1]+math.sqrt(1-tilt**2)*L[2]); flat=L[2]
    # a few big flat cuts across the top of each letter
    from scipy.spatial import cKDTree
    rng=np.random.default_rng(seed); ins=np.argwhere(M>.5); k=int(len(ins)/(cell_*F*F))+8; pts=ins[rng.choice(len(ins),k)].astype(float); dd,ii=cKDTree(pts).query(np.stack([yy.ravel(),xx.ravel()],1),k=2); cell=ii[:,0].reshape(h,w); seam=(dd[:,1]-dd[:,0]).reshape(h,w); ct=rng.uniform(-.34,.42,k)[cell]*cuts
    lum=slope*face+(1-slope)*(flat*.62+ct); lum=np.clip(lum,-.25,1)
    lo,hi=lohi or ((.045,.37) if dark else (.17,.76)); v=lo+(hi-lo)*np.clip((lum+.25)/1.25,0,1)**1.7
    tint=np.array([.90,.98,1.12]); c=v[...,None]*tint
    sm=(1-ss(.35*F,1.3*F,seam))*(1-slope); c+= (sm*(.16 if dark else .20))[...,None]*tint
    rg=np.exp(-((d-W_)/(1.0*F))**2); c+=(rg*(.20 if dark else .26)*np.clip(.5+face*0+flat,0,1))[...,None]*tint      # crisp ridge where slope meets top
    if l is not None: q=ss(.35,.65,nd.gaussian_filter(np.asarray(l).astype(float)/255,1.))*M; c=c*(1-q[...,None]*.85)+q[...,None]*np.array([.62,.72,.82])*.85
    # refracted light: only a thin line near the edges that face away from the light
    away=np.clip(-(np.cos(a)*L[0]+np.sin(a)*L[1])-.25,0,1); band=np.exp(-((d-W_*.62)/(1.9*F))**2)*away**.8*refr; xs=np.nonzero(M.max(0)>.5)[0]; t=(xx-xs[0])/(xs[-1]-xs[0]+1); rb=rbow(t); c=c*(1-band[...,None]*.92)+rb*band[...,None]*1.0
    c+=rb*(np.exp(-((d-W_*.62)/(5.5*F))**2)*away*.20*refr)[...,None]
    # steel rim outside the letter
    D=nd.distance_transform_edt(M<.5); r1,r2=rimw*F,2.2*F; gy2,gx2=np.gradient(nd.gaussian_filter(D,1.2*F)); q=np.hypot(gx2,gy2)+1e-6; f2=(gx2/q*L[0]+gy2/q*L[1]); st=np.clip(.74+.40*f2+.08*np.sin(xx/(26*F)+yy/(40*F)),.42,1); steel=st[...,None]*np.array([.90,.96,1.02])
    rim_=(D>0)*(1-ss(r1-.8,r1+.8,D)); c=np.where(D[...,None]>0,steel,c); inner=np.exp(-((D-0)/(1.0*F))**2)*(D>0); c=c*(1-inner[...,None]*.75)
    A=np.maximum(M,rim_); out_=(1-ss(r1+r2-.8,r1+r2+.8,D)); c=np.where((D>r1)[...,None],np.array([.02,.03,.05]),c); A2=np.maximum(A,out_)
    if sil is not None: c=np.where((A2>.99)[...,None],c,c); under=sil*(1-A2); A3=np.maximum(A2,sil); c=(c*A2[...,None]+np.array([.03,.045,.06])*under[...,None])/np.maximum(A2+under,1e-6)[...,None]; A2=A3
    img=np.dstack([c.clip(0,1),A2]); return Image.fromarray((img*255).round().astype('uint8'))
def stone_piece(p,side,F=2.):
    A,iv,gr,go=glass.layers_hi(p,F); body=np.clip(iv+go,0,1)*(gr<.5)*(A>.5); m=Image.fromarray((body*255).astype('uint8')); s_=(A>.5).astype(float); s_=np.clip(nd.gaussian_filter(s_,1.),0,1); s_=ss(.3,.7,s_)
    i=stone(m,None,F,1,sum(map(ord,p)),bev=9 if p!='J' else 7,lohi=(.045,.40) if side=='black' else (.34,1.02),rimw=1.5,sil=s_,refr=1. if side=='black' else .62,cell_=3600,cuts=.62)
    # steel edge right round the piece
    d=nd.distance_transform_edt(s_>.5); e=(1-ss(3.4*F,4.6*F,d))*ss(.6*F,1.4*F,d)*(s_>.5); a=np.asarray(i).astype(float)/255; yy=np.mgrid[0:a.shape[0],0:a.shape[1]][0]/a.shape[0]; col=(np.array([.86,.93,1.0])*(1.02-.30*yy)[...,None]) if side=='black' else np.array([.10,.13,.17])*np.ones(a.shape[:2]+(1,)); e=e*(.95 if side=='black' else 0); a[...,:3]=a[...,:3]*(1-e[...,None])+col*e[...,None]; return Image.fromarray((a.clip(0,1)*255).round().astype('uint8'))
def stones(ids='K Q R B N P H G L A D X T M S J Z W E V TR'):
    os.makedirs('/home/user/pc/stone_hi',exist_ok=True)
    for p in ids.split():
        for c in('white','black'): stone_piece(p,c).save(f'/home/user/pc/stone_hi/{p}_{c}.png')
def dark():
    for tag,dk in(('black-stone',1),('dark-steel',0)):
        W=[]
        for w,s in(('PRISM',3),('CHESS',8)): m,l=cutword(w,4.2,gap=13); W.append(stone(m,l,2.6,dk,s))
        s=crop(stack(crop(W[0],4),crop(W[1],4),30,scale_b=.95)); al=np.asarray(s.getchannel('A'))[:int(s.height*.012)+8]; ic=np.nonzero(al.max(0)>128)[0].mean(); ex=int(round(s.width-2*ic)); q=Image.new('RGBA',(s.width+abs(ex),s.height),(0,0,0,0)); q.paste(s,(max(0,ex),0)); s=q   # the I sits exactly on the middle line; L=crop(line(W[0],W[1],150),16); globals().update(NOCROP=1); out('title-'+tag,s,L); globals().pop('NOCROP')
if __name__=='__main__':
    if sys.argv[1]=='stones': stones(' '.join(sys.argv[2:]) or 'K Q R B N P H G L A D X T M S J Z W E V TR')
    else:
        for n in sys.argv[1:]: globals()[n]()
