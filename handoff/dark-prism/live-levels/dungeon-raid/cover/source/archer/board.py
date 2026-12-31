# The Archer for the board, drawn by hand as layered shapes in the look of the marble set: white marble, black lines. 512 grid.
import numpy as np, sys; from PIL import Image, ImageDraw; from scipy import ndimage as nd
K=2; S=512*K
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def curve(pts,closed=True,n=14):   # smooth line through the points; a point given as (x,y,1) stays a sharp corner
    P=[p[:2] for p in pts]; C=[len(p)>2 for p in pts]; N=len(P); o=[]
    for i in range(N if closed else N-1):
        p1,p2=np.array(P[i],float),np.array(P[(i+1)%N],float); p0=np.array(P[i-1],float) if (closed or i>0) and not C[i] else p1*2-p2; p3=np.array(P[(i+2)%N],float) if (closed or i<N-2) and not C[(i+1)%N] else p2*2-p1
        m1=(p2-p0)/2 if not C[i] else (p2-p1); m2=(p3-p1)/2 if not C[(i+1)%N] else (p2-p1)
        for t in np.linspace(0,1,n,endpoint=False): o.append(tuple((2*t**3-3*t*t+1)*p1+(t**3-2*t*t+t)*m1+(-2*t**3+3*t*t)*p2+(t**3-t*t)*m2))
    return o if closed else o+[tuple(P[-1])]
def mask(poly): im=Image.new('L',(S,S),0); ImageDraw.Draw(im).polygon([(x*K,y*K) for x,y in poly],fill=255); return np.asarray(im)>127
def pen(pts,w,w2=None,smooth=True):   # a stroke that can taper
    q=curve(pts,False) if smooth else [p[:2] for p in pts]; im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); q=np.array(q); L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=np.linspace(0,L[-1],int(L[-1]*1.5)+2); X=np.interp(t,L,q[:,0]); Y=np.interp(t,L,q[:,1]); W=np.interp(t/L[-1],np.linspace(0,1,len(w)) if hasattr(w,'__len__') else [0,1],w if hasattr(w,'__len__') else [w,w2 or w])/2
    for x,y,r in zip(X,Y,W): d.ellipse([(x-r)*K,(y-r)*K,(x+r)*K,(y+r)*K],fill=255)
    return np.asarray(im)>127
def figure(small):
    st=15 if small else 11; f=1.25 if small else 1.    # line width; f: how much the thin parts are thickened
    A=[]; add=lambda m,lines=(),dark=False:A.append((m,lines,dark))
    add(mask(curve([(122,262),(100,330),(84,420,1),(150,430,1),(300,430,1),(330,420,1),(312,330),(290,255)])))                     # cape
    add(mask(curve([(150,250),(158,320),(134,428,1),(290,428,1),(268,320),(278,250)])),[([(150,331),(210,338),(274,331)],st*1.0),([(150,352),(210,359),(276,352)],st*1.0),([(188,378),(180,424)],st*.75),([(238,378),(246,424)],st*.75)]+([] if small else [([(160,262),(262,328)],st*.8)]))   # tunic and belt
    add(mask([(96,452),(100,430),(326,430),(330,452)])); add(mask(curve([(72,456,1),(354,456,1),(358,500,1),(68,500,1)])))           # foot
    add(pen([(268,252),(330,240),(392,222)],[58,48,38]),[([(340,212),(346,262)],st*.8)])                                            # bow arm
    tip,bot=(338,34),(338,404); 
    for t in(tip,bot): add(pen([t,(196,216)],9*f*1.1,smooth=False),(), 'line')                                                       # string
    add(pen([(318,18),(338,34),(386,86),(418,150),(424,219),(418,288),(386,352),(338,404),(318,420)],[12*f,17*f,24*f,28*f,27*f,28*f,24*f,17*f,12*f]))  # bow
    add(pen([(196,212),(452,212)],13*f,smooth=False)); h=1.15 if small else 1; add(mask([(440,212-34*h),(440+50*h,212),(440,212+34*h),(452,212)]))    # arrow
    add(mask(curve([(400,196),(436,194),(446,214),(444,246),(432,258),(404,254),(394,226)])),[([(410,215),(446,215)],st*.7),([(410,235),(446,235)],st*.7)])  # bow hand
    add(mask(curve([(214,196),(268,214),(306,262),(300,292,1),(276,278),(256,300,1),(232,284),(208,304,1),(184,284),(158,298,1),(140,276),(114,288,1),(112,258),(156,212)])))   # cowl
    add(mask(curve([(206,38,1),(250,52),(288,92),(300,144),(286,196),(252,226),(206,232),(158,222),(132,190),(126,136),(134,84),(120,30,1),(160,26)])))      # hood
    add(mask(curve([(238,76),(274,98),(288,140),(276,186),(246,210),(214,196),(198,150),(206,100)])),(),True)                       # shadow inside
    add(mask(curve([(222,110),(262,110),(280,128),(278,148),(290,166),(278,174),(272,192),(250,212,1),(228,196),(214,164),(212,130)])),
        [([(220,130),(248,140)],st*1.05),([(258,140),(277,132)],st*.95),([(238,150),(240,152)],st*.95),([(261,151),(262,153)],st*.95),([(244,182),(258,177),(274,182)],st*.8)]+([] if small else [([(259,146),(268,165),(256,168)],st*.5)]))   # face
    add(pen([(158,262),(66,206),(62,206)],[56,50,50])); add(pen([(62,206),(140,214),(192,220)],[52,48,38]),[([(140,192),(138,238)],st*.8)])   # drawing arm
    add(mask(curve([(186,196),(214,190),(232,202),(234,226),(222,242),(192,242),(180,220)])),[([(206,212),(236,212)],st*.65),([(206,227),(234,227)],st*.65)])   # its hand
    return A,st
def draw(kind,small,size,outer):
    A,st=figure(small); C=np.zeros((S,S,3)); Al=np.zeros((S,S),bool); ink=np.array([.03,.043,.058]) if kind=='white' else np.array([.82,.86,.91]); rng=np.random.default_rng(11)
    q=nd.zoom(rng.normal(0,1,(8,8)),S/8,order=3)[:S,:S]+.45*nd.zoom(rng.normal(0,1,(22,22)),S/22,order=3)[:S,:S]; vein=nd.gaussian_filter(np.exp(-(q/.016)**2),1)
    acc=np.zeros((S,S,3)); cov=np.zeros((S,S))
    for m,lines,mode in A:
        o=nd.distance_transform_edt(~m)<=st*K*(.55 if mode=='line' else .5); inn=nd.distance_transform_edt(m)
        if mode is True: C[m]=ink*(.9 if kind=='white' else .0)+(0 if kind=='white' else .03); Al|=m; continue
        r=(20 if not small else 24)*K; hgt=np.sqrt(np.clip(1-(1-np.clip(inn/r,0,1))**2,0,1)); hgt=nd.gaussian_filter(hgt,2.2*K); gy,gx=np.gradient(hgt*r); lit=(-gx*-.55-gy*-.80); v=.93+.30*np.clip(lit,-1,.30)-.12*(1-hgt); 
        if kind=='white': col=np.clip(v-vein*.30,.42,1)[...,None]*np.array([.985,.985,.99])
        else: col=np.clip(.10+.22*np.clip(lit+.15,0,1)+vein*.22,0,1)[...,None]*np.array([.98,1,1.1])
        C[o]=ink; C[m]=col[m]; Al|=o|m
        for pts,w in lines: l=pen(pts,w)&m; C[l]=ink
    d=nd.distance_transform_edt(~Al); out=d<=outer*K; C[~Al]=ink; a=out
    if kind=='black': a=d<=(outer+7)*K; C[a&~out]=(.03,.04,.06)
    im=Image.fromarray((np.dstack([C.clip(0,1),a])*255).round().astype('uint8')); b=im.getchannel('A').getbbox(); im=im.crop(b); w=max(im.size); z=Image.new('RGBA',(w,w)); z.paste(im,((w-im.width)//2,w-im.height)); return z.resize((size,size),Image.LANCZOS)
def undead(a): r,g,b,al=a.split(); return Image.merge('RGBA',(r.point(lambda v:int(v*.62)),g.point(lambda v:min(255,int(v*1.02+16))),b.point(lambda v:int(v*.72)),al))
draw('white',False,440,7).save('archer/big-arc.png'); draw('white',False,1024,7).save('archer/archer-large.png'); draw('white',True,132,8).save('archer/arc.png'); undead(draw('black',True,132,5)).save('archer/uarc.png')
