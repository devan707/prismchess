# roman.py : hand-drawn bold Roman capitals for PRISM CHESS, carved in steel. Every shape is drawn here, no font.
import math,sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from scene import ss
import logo as lg
R='/mnt/project-files/ludo-prism-chess/'
def bz(p0,p1,p2,n=14): return [tuple((1-t)**2*np.array(p0)+2*t*(1-t)*np.array(p1)+t*t*np.array(p2)) for t in np.linspace(0,1,n)]
def stem(x,w,s=9,t=0,b=100,top=True,sl=None,sr=None):
    sl=s if sl is None else sl; sr=s if sr is None else sr; e=.7   # e: the sides pinch in a little, like cut letters
    P=[(x-sl,t),(x+w+sr,t),(x+w+sr,t+3.4)]+bz((x+w+sr,t+3.4),(x+w,t+4.5),(x+w,t+15)) if top else [(x,t),(x+w,t)]
    P+=[(x+w-e,50)]+bz((x+w,b-15),(x+w,b-4.5),(x+w+sr,b-3.4))+[(x+w+sr,b),(x-sl,b),(x-sl,b-3.4)]+bz((x-sl,b-3.4),(x,b-4.5),(x,b-15))+[(x+e,50)]
    if top: P+=bz((x,t+15),(x,t+4.5),(x-sl,t+3.4))
    return P
def stroke(pts,ws,n=22):   # smooth pen stroke with changing width
    pts=np.array(pts,float); ws=np.array(ws,float); from scipy.interpolate import CubicSpline
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(pts,axis=0).T))]; t=np.linspace(0,d[-1],n*len(pts)); c=CubicSpline(d,pts); p=c(t); v=c(t,1); v/=np.hypot(*v.T)[:,None]; w=np.interp(t,d,ws)[:,None]/2; nrm=np.stack([-v[:,1],v[:,0]],1); return [tuple(q) for q in p+nrm*w]+[tuple(q) for q in (p-nrm*w)[::-1]]
def ell(cx,cy,rx,ry,a0,a1,n=60,p=2.15): 
    o=[]
    for a in np.radians(np.linspace(a0,a1,n)): c,s=math.cos(a),math.sin(a); o.append((cx+rx*abs(c)**(2/p)*(1 if c>=0 else -1),cy+ry*abs(s)**(2/p)*(1 if s>=0 else -1)))
    return o
def bowl(x,y0,y1,rx,th,tn): return [(x-14,y0)]+ell(x,(y0+y1)/2,rx,(y1-y0)/2,-90,90)+[(x-14,y1),(x-14,y1-tn)]+ell(x,(y0+y1)/2,rx-th,(y1-y0)/2-tn,90,-90)+[(x-14,y0+tn)]
def tower(x,w,s=6.5,b=100):   # stem with a battlement on top
    L,Rr=x-s,x+w+s; W=Rr-L; m=W/5; P=[(L,-15),(L+m,-15),(L+m,-8.5),(L+2*m,-8.5),(L+2*m,-15),(L+3*m,-15),(L+3*m,-8.5),(L+4*m,-8.5),(L+4*m,-15),(Rr,-15),(Rr,1)]+bz((Rr,1),(x+w,4),(x+w,13)); q=stem(x,w,9,0,b,top=False); return P+q[2:]+bz((x,13),(x,4),(L,1))
S_=[stroke([(56,22),(48,10.5),(34,5.2),(19,9.5),(12.5,24),(20,38),(35,49),(49.5,61),(52,77),(42,90.5),(27,94.8),(13,89),(5.5,77)],[8,9,9.5,13,19,22.5,23.5,22.5,19,13,9.5,9,8]),[(53.5,1),(59.5,1),(59.5,31),(56,31),(46,12)],[(2,68),(5.5,68),(16,88),(8,99),(2,99)]]
G={ # width, shapes added, shapes cut
'P':(70,[stem(9,22),bowl(31,0,58,37,21,8.5)],[]),
'R':(86,[stem(9,22),bowl(31,0,55,35,20.5,8.5),[(28,48),(50,48),(76,88)]+bz((76,88),(81,95.5),(91,96.6))+[(91,100),(64,100),(62,97)]],[]),
'S':(62,S_,[]),
'M':(118,[stem(8,9.5,8,sr=6),[(5,0),(31,0),(68,72),(58,100),(54,100),(9,12)],[(59,99),(54,86),(90,0),(99,0),(99,7)],stem(91,22,8,sl=0)],[]),
'C':(88,[stroke([(80,25),(69,10),(51,5),(30,12),(14,33),(11.8,50),(14,67),(30,88),(51,95),(70,90),(83,76)],[8,9,10,14,21,23.5,21,14,10,8,3]),[(78,1),(84,1),(84,33),(80,33),(68,12)]],[]),
'H':(104,[tower(9,22),tower(72,22),[(28,44),(75,44),(75,53),(28,53)]],[]),
'E':(66,[stem(9,22,sr=0),[(20,0),(58,0),(60,24),(56.5,24)]+bz((56.5,24),(53,9),(40,8.5))+[(20,8.5)],[(20,45),(40,45),(45,36),(48.5,36),(48.5,63),(45,63),(40,53.5),(20,53.5)],[(20,91.5),(42,91.5)]+bz((42,91.5),(57,91),(61.5,73))+[(65,73),(62,100),(20,100)]],[]),
'I':(30,[],[])}
def word(w,k=8,gap=13.5,seed=3):
    pad=46; W=sum(G[c][0] for c in w)+gap*(len(w)-1); wd,h=int((W+2*pad)*k),int((136+2*pad)*k); oy=pad+20; m=Image.new('L',(wd,h),0); fm=Image.new('F',(wd,h),-1); lm=Image.new('L',(wd,h),0); x=pad
    for i,c in enumerate(w):
        f=lambda p:[((x+a)*k,(oy+b)*k) for a,b in p]
        for p in G[c][1]: ImageDraw.Draw(m).polygon(f(p),fill=255)
        if c=='I':
            T,Bt,A1,A2,B1,B2,Ct,Cb=(15,-22),(15,116),(0,6),(30,6),(0,94),(30,94),(17.5,17),(17.5,83); d=ImageDraw.Draw(fm); dl=ImageDraw.Draw(lm); ImageDraw.Draw(m).polygon(f([T,A2,B2,Bt,B1,A1]),fill=255)
            for p,v in(((T,A1,Ct),1.),((T,Ct,A2),.62),((A1,B1,Cb,Ct),.84),((A2,B2,Cb,Ct),.36),((B1,Bt,Cb),.56),((B2,Bt,Cb),.20)): d.polygon(f(p),fill=v)
            for p in((T,Ct),(A1,Ct,A2),(Ct,Cb),(B1,Cb,B2),(Cb,Bt)): dl.line(f(p),fill=255,width=int(1.1*k))
        x+=G[c][0]+gap+(0 if c!='P' else -2)
    M=(nd.distance_transform_edt(np.asarray(m)<128)<=1.25*k).astype(float); M=ss(.3,.7,nd.gaussian_filter(M,.25*k)); din=nd.distance_transform_edt(M>.5); g=nd.gaussian_filter(din,.32*k); gy,gx=np.gradient(g); n=np.hypot(gx,gy); nx,ny=-gx/(n+1e-6),-gy/(n+1e-6); st=np.clip(n*1.25,0,1)      # cut to a sharp ridge down the middle of each stroke
    L=np.array([-.52,-.74]); f=(nx*L[0]+ny*L[1])*st; yy,xx=np.mgrid[0:h,0:wd].astype(float); ty=(yy/k-oy)/100
    v=.80+.24*np.clip(f,0,1)**.8+.47*np.clip(f,-1,0); v=v-.05*ty; ref=np.clip(ny,0,1)*st*np.exp(-(din/(2.6*k))**2)*.10; v=v+ref   # a little light bounced back from below
    ed=np.exp(-((din-.55*k)/(.45*k))**2)*np.clip(f,0,1); v=v+(1-v)*ed*.8
    c=v[...,None]*np.array([.955,.985,1.035]); I=np.asarray(fm); q=np.asarray(lm)/255.; c=np.where((I>=0)[...,None],((.20+.82*I.clip(0,1))[...,None]*np.array([.95,.985,1.03])),c); c=c*(1-q[...,None]*.85)+q[...,None]*.85
    D=nd.distance_transform_edt(M<.5); r=2.6*k; o=1-ss(r-1.5,r+1.5,D); a=np.maximum(M,o); c=c*M[...,None]+np.array([.02,.03,.04])*(1-M[...,None]); im=Image.fromarray((np.dstack([c.clip(0,1),a])*255).round().astype('uint8')); return im.resize((wd//2,h//2),Image.LANCZOS)
def titles(tag='roman-steel'):
    A,B=word('PRISM',seed=3),word('CHESS',seed=8); a,b=lg.crop(A,2),lg.crop(B,2); s=lg.crop(lg.stack(a,b,22,scale_b=.985),2)
    al=np.asarray(s.getchannel('A'))[:8]; ic=np.nonzero(al.max(0)>128)[0].mean(); ex=int(round(s.width-2*ic)); q=Image.new('RGBA',(s.width+abs(ex),s.height),(0,0,0,0)); q.paste(s,(max(0,ex),0)); l=lg.crop(lg.line(A,B,120),4)
    pd=60; z=Image.new('RGBA',(q.width+2*pd,q.height+2*pd),(0,0,0,0)); z.paste(q,(pd,pd)); al=np.asarray(z.getchannel('A'))/255.; d=nd.distance_transform_edt(al<.5); H_=np.zeros_like(al); H_[int(z.height*.46):]=1; H_=nd.gaussian_filter(H_,30); X_=np.exp(-((np.arange(z.width)-z.width/2)/(.045*z.width))**2)[None]; Y_=(1-ss(pd+q.height*.93,pd+q.height*.985,np.arange(z.height)*1.))[:,None]; sh=np.exp(-(np.maximum(d-26,0)/22)**2)*0*H_*np.clip(X_*1.5,0,1)*Y_; b=Image.fromarray(np.dstack([np.full(al.shape,5),np.full(al.shape,18),np.full(al.shape,14),sh*255]).astype('uint8')); b.alpha_composite(z); q=b.crop((pd,pd,pd+q.width,pd+q.height))   # soft dark behind the second word, so the beam doesn't show between its letters
    for n,i in(('stacked',q),('one-line',l)): i=lg.fit(i,2000); f=f'{R}title/title-v3-{tag}_{n}'; i.save(f+'.png',optimize=True); i.save(f+'.webp',quality=92,method=6); print(n,i.size)
if __name__=='__main__': titles()
