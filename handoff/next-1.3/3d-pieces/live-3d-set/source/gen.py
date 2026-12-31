# gen.py NAME OUTDIR [step] : king, queen and bishop drawn in code. A clean solid, cut into triangles, with baked shade and its own dark marble.
import sys,os,io,subprocess,tempfile,numpy as np
from skimage import measure
from scipy.interpolate import PchipInterpolator
name,OUT=sys.argv[1],sys.argv[2]+'/'; step=float(sys.argv[3]) if len(sys.argv)>3 else .0085; kind,ver=name.split('-'); os.makedirs(OUT,exist_ok=True)
H={'king':1.98,'queen':1.68,'bishop':1.58}[kind]
hyp=np.hypot; mx,mn=np.maximum,np.minimum
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def bead(r,y,R,Y,a,b): # a rounded ring: R out, half as wide as a, half as high as b
    q0,q1=(r-(R-a))/a,(y-Y)/b; return (hyp(q0,q1)-1)*min(a,b)
def disc(r,y,R,y0,y1,e): # a flat round plate with soft edges
    dx,dy=r-(R-e),np.abs(y-(y0+y1)/2)-((y1-y0)/2-e); return hyp(mx(dx,0),mx(dy,0))+mn(mx(dx,dy),0)-e
def turned(r,y,pts): # a smooth turned shape through these (height, radius) points
    ys,rs=np.array(pts).T; f=PchipInterpolator(ys,rs); yy=np.clip(y,ys[0],ys[-1]); R=f(yy); s=f(yy,1); d=(r-R)/np.sqrt(1+s*s); return mx(d,mx(ys[0]-y,y-ys[-1]))
def ball(x,y,z,c,R): return np.sqrt((x-c[0])**2+(y-c[1])**2+(z-c[2])**2)-R
def body(x,y,z):
    r=hyp(x,z)
    if kind=='king':
        d=disc(r,y,.49,0,.115,.03); d=smin(d,bead(r,y,.462,.20,.12,.085),.012); d=smin(d,bead(r,y,.385,.355,.10,.062),.012)
        d=smin(d,turned(r,y,[(.05,.40),(.40,.32),(.47,.262),(.60,.205),(.76,.165),(.90,.165),(1.0,.21),(1.10,.17)]),.012)
        d=smin(d,bead(r,y,.285,1.0,.09,.045),.01); return smin(d,bead(r,y,.225,1.075,.06,.03),.008)
    if kind=='queen':
        d=disc(r,y,.46,0,.105,.03); d=smin(d,bead(r,y,.425,.185,.11,.08),.012); d=smin(d,bead(r,y,.33,.33,.09,.058),.012)
        d=smin(d,turned(r,y,[(.05,.36),(.36,.275),(.44,.225),(.56,.185),(.72,.15),(.86,.15),(.95,.19),(1.05,.15)]),.012)
        d=smin(d,bead(r,y,.265,.95,.085,.043),.01); return smin(d,bead(r,y,.205,1.02,.055,.028),.008)
    d=disc(r,y,.42,0,.10,.028); d=smin(d,bead(r,y,.385,.17,.10,.072),.012); d=smin(d,bead(r,y,.30,.295,.08,.05),.012)
    d=smin(d,turned(r,y,[(.05,.33),(.32,.245),(.40,.195),(.52,.155),(.66,.125),(.78,.125),(.86,.16),(.95,.12)]),.012)
    d=smin(d,bead(r,y,.235,.855,.075,.036),.01); return smin(d,bead(r,y,.178,.918,.05,.025),.008)
def cross(x,y,z,y0,y1,w,t): # a cross with arms that widen, flat side towards x
    ym=y0+(y1-y0)*.56; a=np.abs(z); b=np.abs(y-ym); e=.012; half=(y1-ym)
    up=a-(.044+.066*np.clip(b/half,0,1)**1.3); v=mx(up,np.abs(y-(y0+y1)/2)-(y1-y0)/2)
    side=b-(.044+.062*np.clip(a/w,0,1)**1.3); h=mx(side,a-w); d=mn(v,h); return smax(d,np.abs(x)-t,.02)
def sectors(x,z,n,off=0): a=np.arctan2(z,x)+off; k=2*np.pi/n; return (a+k/2)%k-k/2
def head(x,y,z):
    r=hyp(x,z)
    if name=='king-1':
        d=turned(r,y,[(1.06,.165),(1.12,.165),(1.22,.187),(1.32,.226),(1.375,.246),(1.40,.24)]); d=smin(d,bead(r,y,.264,1.375,.045,.032),.01)
        d=smin(d,turned(r,y,[(1.36,.225),(1.41,.195),(1.45,.135),(1.48,.085),(1.50,.06)]),.012); d=smin(d,bead(r,y,.092,1.485,.05,.028),.01)
        return smin(d,cross(x,y,z,1.46,1.98,.205,.064),.01)
    if name=='king-2': # a closed crown: a band, eight bows and a cross on an orb
        d=turned(r,y,[(1.06,.165),(1.12,.19),(1.17,.235),(1.20,.245)]); d=smin(d,bead(r,y,.272,1.205,.055,.038),.01)
        a=sectors(x,z,8); R=.268; dome=np.sqrt(r**2+((y-1.255)/.92)**2)-R; w=np.abs(a)*mx(r,.02)
        groove=mx(dome+.045,0*r); bow=smax(np.sqrt(r**2+((y-1.255)/.92)**2)-(R+.012),w-(.022+.18*r*.35),.014)
        d=smin(d,smin(dome+.045,bow,.008),.01); d=smin(d,ball(x,y,z,(0,1.505,0),.066),.012); return smin(d,cross(x,y,z,1.52,1.98,.19,.062),.01)
    if name=='queen-1': # a coronet: an open cup with eight broad points
        cup=turned(r,y,[(1.0,.145),(1.08,.15),(1.22,.187),(1.36,.243),(1.47,.292),(1.53,.312)]); inn=turned(r,y,[(1.35,.10),(1.38,.18),(1.43,.225),(1.50,.262),(1.60,.30)]); d=smax(cup,-inn,.012)
        a=sectors(x,z,8); s=a*mx(r,.05); tooth=np.abs(s)-.112*np.clip((1.545-y)/.165,0,1)**.8; d=smax(d,mn(tooth,y-1.38),.012); d=smin(d,np.sqrt((r*np.cos(a)-.300)**2+(y-1.525)**2+s**2)-.030,.012)
        d=smin(d,turned(r,y,[(1.25,.15),(1.36,.205),(1.44,.175),(1.51,.105),(1.555,.055)]),.012); return smin(d,ball(x,y,z,(0,1.603,0),.077),.012)
    if name=='queen-2': # eight thick points, each with a pearl
        d=turned(r,y,[(1.0,.145),(1.08,.155),(1.18,.20),(1.27,.232),(1.30,.225)]); d=smin(d,bead(r,y,.252,1.245,.045,.034),.01)
        d=smin(d,turned(r,y,[(1.25,.21),(1.34,.195),(1.43,.15),(1.50,.08),(1.54,.045)]),.012); d=smin(d,ball(x,y,z,(0,1.61,0),.070),.012)
        a=sectors(x,z,8); q=r*np.cos(a); s=r*np.sin(a); t=np.clip((y-1.24)/.25,0,1); c=.225+.062*t; d=smin(d,mx(hyp((q-c)*1.15,s)-(.060-.032*t),mx(1.24-y,y-1.49)),.012)
        return smin(d,np.sqrt((q-.290)**2+(y-1.505)**2+s**2)-.043,.008)
    pts=[(.90,.12),(.95,.15),(1.02,.186),(1.10,.200),(1.19,.186),(1.30,.140),(1.40,.082),(1.47,.040),(1.50,.030)] if ver=='1' else [(.90,.125),(.94,.165),(1.0,.188),(1.10,.196),(1.21,.176),(1.32,.130),(1.42,.075),(1.48,.036),(1.51,.028)]
    d=turned(r,y,pts)
    if ver=='1': # a deep slit, seen from both sides of the board
        u=(z+.005)*np.sin(.62)*1.0+(y-1.155)*np.cos(.62)*-1.0+0; A=.68; n=-(z)*np.sin(A)+(y-1.13)*np.cos(A); along=z*np.cos(A)+(y-1.13)*np.sin(A); d=smax(d,-mx(np.abs(n)-.040,-along-.02),.012)
    else: # an open notch, like a mouth
        A=.60; n=-(z)*np.sin(A)+(y-1.12)*np.cos(A); along=z*np.cos(A)+(y-1.12)*np.sin(A); d=smax(d,-mx(np.abs(n)-(.012+.21*np.clip(along+.03,0,1)),-along-.03),.012); d=smin(d,bead(r,y,.198,.985,.03,.026),.008)
    return smin(d,ball(x,y,z,(0,H-.052,0),.052),.012)
def solid(x,y,z): return smin(body(x,y,z),head(x,y,z),.006)
g=lambda a,b: np.arange(a,b+step,step,dtype='f4')
X,Y,Z=g(-.53,.53),g(-.03,H+.03),g(-.53,.53); V=np.empty((len(X),len(Y),len(Z)),'f4')
for i,x in enumerate(X): yy,zz=np.meshgrid(Y,Z,indexing='ij'); V[i]=mx(solid(np.full_like(yy,x),yy,zz),-yy)
P,I,_,_=measure.marching_cubes(V,0,spacing=(step,)*3); P=P+[X[0],Y[0],Z[0]]; I=I[:,::-1].copy()
f=lambda Q: mx(solid(Q[:,0],Q[:,1],Q[:,2]),-Q[:,1])
def grad(Q,e=.004): return np.stack([f(Q+np.eye(3)[k]*e)-f(Q-np.eye(3)[k]*e) for k in range(3)],1)/(2*e)
for _ in range(2): G=grad(P,.002); P=P-G*(f(P)/np.maximum(.2,(G**2).sum(1)))[:,None]*.8
N=grad(P,.004); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]]; fn=np.cross(b-a,c-a)
if (fn*N[I[:,0]]).sum()<0: I=I[:,::-1].copy()
P[:,1]=np.clip(P[:,1],0,None); print(name,'fine',len(P),len(I),'height',P[:,1].max().round(3)); np.savez(OUT+name+'_raw.npz',P=P.astype('f4'),N=N.astype('f4'),I=I.astype('u4'))
