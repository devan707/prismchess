# The open country between quests. It repeats every 16 squares, so the map can be as long as its list of quests.
from base import *
PX=float(sys.argv[2]); SPP=int(sys.argv[3]); s=reset(); P=16; R=random.Random(11); rs=np.random.RandomState(5)
def pnoise(nx,ny,sx,sy):
    """smooth noise on a lattice that wraps in y"""
    g=rs.rand(nx+3,ny)
    def f(x,y):
        u=(x/ sx)%(nx+1); v=(y/P*ny)%ny; i=np.floor(u).astype(int); j=np.floor(v).astype(int); a=u-i; b=v-j; a=a*a*(3-2*a); b=b*b*(3-2*b)
        return (g[i,j]*(1-a)+g[i+1,j]*a)*(1-b)+(g[i,(j+1)%ny]*(1-a)+g[i+1,(j+1)%ny]*a)*b-.5
    return f
N=[pnoise(10,8,2.,0),pnoise(20,16,1.,0),pnoise(40,32,.5,0),pnoise(80,64,.25,0)]
river=lambda y: 1.35*np.sin(2*np.pi*y/P+.6)+.55*np.sin(4*np.pi*y/P+2.)
def H(x,y):
    x=np.asarray(x,float); y=np.asarray(y,float); X=x+12
    e=np.clip((np.abs(x)-2.3)/2.2,0,1); e=e*e*(3-2*e)
    n=N[0](X,y)*1.0+N[1](X,y)*.55+N[2](X,y)*.25
    h=e*(.55+2.1*n)+(1-e)*(n*.20+.03)+N[3](X,y)*.03
    d=np.abs(x-river(y)); w=.50+.10*np.sin(6*np.pi*y/P); b=np.clip(1-d/w,0,1); b=b*b*(3-2*b)
    return h*(1-b)-.42*b
nx,ny=300,960; xs=np.linspace(-6,6,nx+1); ys=np.linspace(-12,36,ny+1)
A,B=np.meshgrid(xs,ys,indexing='ij'); Z=H(A,B); V=np.stack([A,B,Z],-1).reshape(-1,3)
i,j=np.meshgrid(np.arange(nx),np.arange(ny),indexing='ij'); q=(i*(ny+1)+j).ravel(); F=np.stack([q,q+ny+1,q+ny+2,q+1],-1)
me=bpy.data.meshes.new('ground'); me.from_pydata(V.tolist(),[],F.tolist())
g=G('ground'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); ge=g.n('ShaderNodeNewGeometry'); sp=g.n('ShaderNodeSeparateXYZ'); g.l(ge.outputs['Position'],sp.inputs[0])
ch=g.n('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value=1.; mp=g.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,0); mp.inputs['Location'].default_value=(0.0001,0.0001,.5); g.l(ge.outputs['Position'],mp.inputs[0]); g.l(mp.outputs[0],ch.inputs['Vector'])
# noise that wraps with the land: y goes round a circle
def wrapped(scale,det):
    ma=lambda op,a,b=None: (lambda m:(g.l(a,m.inputs[0]) if hasattr(a,'is_output') else setattr(m.inputs[0],'default_value',a), (g.l(b,m.inputs[1]) if hasattr(b,'is_output') else setattr(m.inputs[1],'default_value',b)) if b is not None else 0, m.outputs[0])[2])(g.n('ShaderNodeMath',operation=op))
    t=ma('MULTIPLY',sp.outputs[1],2*math.pi/P); r=P/(2*math.pi); c=g.n('ShaderNodeCombineXYZ'); g.l(sp.outputs[0],c.inputs[0]); g.l(ma('MULTIPLY',ma('SINE',t),r),c.inputs[1]); g.l(ma('MULTIPLY',ma('COSINE',t),r),c.inputs[2])
    n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=det; g.l(c.outputs[0],n.inputs['Vector']); return n.outputs[0]
n1=wrapped(1.1,6); n2=wrapped(9,8)
gA=g.ramp(n1,[(.3,(.030,.040,.044)),(.7,(.062,.078,.078))]); gB=g.ramp(n1,[(.3,(.085,.100,.112)),(.7,(.150,.170,.180))])
c=g.mix(gA,gB,ch.outputs['Fac']); hi=g.ramp(sp.outputs[2],[(0,(1,1,1)),(1,(1,1,1))])
bk=g.ramp(sp.outputs[2],[(0,(0,0,0)),(.0001,(1,1,1))])      # below the water line: bare bed
mr=g.n('ShaderNodeMapRange'); mr.inputs[1].default_value=-.22; mr.inputs[2].default_value=-.03; g.l(sp.outputs[2],mr.inputs[0]); c=g.mix((.10,.105,.12),c,mr.outputs[0])
mr=g.n('ShaderNodeMapRange'); mr.inputs[1].default_value=.55; mr.inputs[2].default_value=1.05; g.l(sp.outputs[2],mr.inputs[0]); c=g.mix(c,(.20,.215,.25),mr.outputs[0])   # pale tops
g.l(c,p.inputs['Base Color']); pset(p,Roughness=.85,Specular_IOR_Level=.25)
bu=g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value=.55; bu.inputs['Distance'].default_value=.05; g.l(n2,bu.inputs['Height']); g.l(bu.outputs[0],p.inputs['Normal'])
link(me,'ground',g.m,smooth=180)
# water
g=G('water'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); ge=g.n('ShaderNodeNewGeometry'); sp=g.n('ShaderNodeSeparateXYZ'); g.l(ge.outputs['Position'],sp.inputs[0])
n=wrapped(3.2,4); bu=g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value=.22; bu.inputs['Distance'].default_value=.05; g.l(n,bu.inputs['Height']); g.l(bu.outputs[0],p.inputs['Normal'])
t=wrapped(.22,2); g.l(g.ramp(t,[(.25,(.42,.28,.50)),(.42,(.28,.34,.56)),(.55,(.24,.44,.50)),(.68,(.34,.46,.42)),(.8,(.50,.38,.40))],'EASE'),p.inputs['Emission Color']); pset(p,Emission_Strength=.22,Roughness=.12,Specular_IOR_Level=.8); p.inputs['Base Color'].default_value=(.02,.03,.045,1)
me=bpy.data.meshes.new('water'); me.from_pydata([(-6,-12,-.15),(6,-12,-.15),(6,36,-.15),(-6,36,-.15)],[],[(0,1,2,3)]); link(me,'water',g.m)
# pines and boulders, the same on every repeat
PINE=stone('pine',(.045,.085,.080),(.11,.17,.16),(.7,.9),.5,14); BARK=stone('bark',(.03,.025,.022),(.06,.05,.045)); ROCK=stone('rock',(.07,.075,.085),(.17,.18,.20))
def pine_mesh(k):
    q=random.Random(k); V=[];F=[]; m=11
    for t in range(4):
        z0=.16+t*.19; r=.25*(1-t*.21); z1=z0+.30
        b=len(V)
        for i in range(m): a=2*math.pi*i/m+t*.4; rr=r*(1 if i%2 else .72)*q.uniform(.88,1.12); V.append((rr*math.cos(a),rr*math.sin(a),z0-(.05 if i%2 else 0)+q.uniform(-.015,.015)))
        V.append((0,0,z1)); V.append((0,0,z0+.06))
        for i in range(m): F.append((b+i,b+(i+1)%m,b+m)); F.append((b+(i+1)%m,b+i,b+m+1))
    b=len(V); 
    for z in(0,.22):
        for i in range(6): V.append((.03*math.cos(i*math.pi/3),.03*math.sin(i*math.pi/3),z))
    for i in range(6): F.append((b+i,b+(i+1)%6,b+6+(i+1)%6,b+6+i))
    me=bpy.data.meshes.new('pine'); me.from_pydata(V,[],F); me.materials.append(PINE); return me
pines=[pine_mesh(k) for k in range(5)]
def rock_mesh(k):
    q=np.random.RandomState(k); b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=3,radius=1); d=[q.normal(size=3) for _ in range(9)]; d=[x/np.linalg.norm(x) for x in d]; c=[q.uniform(.55,.85) for _ in d]
    for v in b.verts:
        w=np.array(v.co)
        for a,h in zip(d,c):
            t=w@a
            if t>h: w=w-a*(t-h)
        v.co=w*np.array((1,.85,.7))
    me=bpy.data.meshes.new('rock'); b.to_mesh(me); b.free(); me.materials.append(ROCK); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(28)); return me
rocks=[rock_mesh(k) for k in range(4)]
spots=[]
def free(x,y,d): return all((x-a)**2+min(abs(y-b),P-abs(y-b))**2>(d+e)**2*.25 for a,b,e in spots)
def scatter(n,kind):
    k=0; tries=0
    while k<n and tries<20000:
        tries+=1; x=R.uniform(-5.4,5.4); y=R.uniform(0,P); ax=abs(x); dr=abs(x-float(river(y)))
        dens=float(N[0](np.array(x*1.7+13),np.array(y*2%P)))+.5
        if kind=='pine':
            if ax<2.55 and R.random()>.035: continue
            if dr<.62 or dens<.36 and R.random()>.12: continue
            sz=R.uniform(.75,1.35); d=.30*sz
        else:
            if ax<1.8 and R.random()>.12 or dr<.45 and R.random()>.35: continue
            sz=R.uniform(.05,.17); d=sz*2
        if not free(x,y,d): continue
        spots.append((x,y,d)); k+=1; z=float(H(x,y)); me=R.choice(pines if kind=='pine' else rocks); a=R.uniform(0,360); l=R.uniform(-4,4)
        for r in(-P,0,P):
            if -11<y+r<34: link(me,kind,None,T(x,y+r,z-.03)@Rot(a,'Z')@Rot(l,'X')@Matrix.Scale(sz,4))
scatter(230,'pine'); scatter(70,'rock')
moon(4.6,.5); h=P*SY; ortho(0,h/2+0*SZ,8,h,PX); out(sys.argv[1],SPP,exp=.2)
