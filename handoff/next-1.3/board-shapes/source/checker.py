# Cube grid: 4 by 4 by 4 small glass cubes, like a Rubik's cube you can see into. Every piece stands inside a cube.
from boards import *
s=reset(); s.cycles.transparent_max_bounces=80; M=colors(); world(.5)
N=int(os.environ.get('N',4)); S=1.86; GAP=.13; P=S+GAP; Z0=.42
def at(x,y,z): return Vector(((x-(N-1)/2)*P,(y-(N-1)/2)*P,Z0+z*P))   # the middle of a small cube's floor. x: to the right, y: away from us, z: up
def pane(name,tint,frost,white,lit=0.,litcol=(1,1,1),ior=1.045):
    g=G(name); tr=g.n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(*tint,1)
    d=g.n('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(*white,1); tl=g.n('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=(*white,1)
    a=g.n('ShaderNodeMixShader'); a.inputs[0].default_value=.5; g.l(d.outputs[0],a.inputs[1]); g.l(tl.outputs[0],a.inputs[2]); body=a.outputs[0]
    if lit:
        e=g.n('ShaderNodeEmission'); e.inputs[0].default_value=(*litcol,1); e.inputs[1].default_value=lit; q=g.n('ShaderNodeAddShader'); g.l(body,q.inputs[0]); g.l(e.outputs[0],q.inputs[1]); body=q.outputs[0]
    m=g.n('ShaderNodeMixShader'); m.inputs[0].default_value=frost; g.l(tr.outputs[0],m.inputs[1]); g.l(body,m.inputs[2])
    gl=g.n('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=.12; fr=g.n('ShaderNodeFresnel'); fr.inputs[0].default_value=ior
    o=g.n('ShaderNodeMixShader'); g.l(fr.outputs[0],o.inputs[0]); g.l(m.outputs[0],o.inputs[1]); g.l(gl.outputs[0],o.inputs[2]); g.l(o.outputs[0],g.out.inputs[0]); return g.m
def edge(name,col,power,see):
    g=G(name); e=g.n('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=power
    d=g.n('ShaderNodeBsdfPrincipled'); d.inputs['Base Color'].default_value=(*col,1); pset(d,Roughness=.15,Coat_Weight=.5)
    ad=g.n('ShaderNodeAddShader'); g.l(e.outputs[0],ad.inputs[0]); g.l(d.outputs[0],ad.inputs[1])
    t=g.n('ShaderNodeBsdfTransparent'); m=g.n('ShaderNodeMixShader'); m.inputs[0].default_value=1-see; g.l(t.outputs[0],m.inputs[1]); g.l(ad.outputs[0],m.inputs[2]); g.l(m.outputs[0],g.out.inputs[0]); return g.m
MAT={}
for k,(tint,fw,ff,white,ec) in {'dark':((.33,.74,.58),.05,.55,(.02,.22,.15),(.03,.30,.21)),'light':((.98,.985,.99),.055,.34,(.86,.91,.94),(.62,.72,.78))}.items():
    MAT[k]=(pane(k+' wall',tint,fw,white),pane(k+' floor',tint,ff,white),edge(k+' edge',ec,.10,.10),edge(k+' inner edge',ec,.02,.88))
LC=(.62,.66,1.)
# a cube the dragon can go to keeps its own color, so the checkerboard is never broken: only its edges glow
MAT['lit dark']=(*MAT['dark'][:2],edge('lit dark edge',(.16,.80,.58),.9,0),MAT['dark'][3]); MAT['lit light']=(*MAT['light'][:2],edge('lit light edge',(.78,.84,1),1.3,0),MAT['light'][3])
def cubelet(c,mats,outer,cell):
    """one small glass cube: six thin faces and rounded, brighter edges"""
    h=S/2; r=.036; z0=c.z-.02; q=[(c.x+a*h,c.y+b*h) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]; i=r*.6
    lo=[(x,y,z0) for x,y in q]; hi=[(x,y,z0+S) for x,y in q]
    for k in range(4):
        j=(k+1)%4; x_,y_,_=cell
        if not (y_==0,x_==N-1,y_==N-1,x_==0)[k]: continue   # glass sides only on the outside of the big cube, so the inside stays clear
        build('wall',[lo[k],lo[j],hi[j],hi[k]],[(0,1,2,3)],mats[0],False)
    build('floor',lo,[(0,1,2,3)],mats[1],False); 
    if cell[2]==N-1: build('roof',hi,[(0,1,2,3)],mats[0],False)
    for o in bpy.context.collection.objects[-7:]:
        if o.name.startswith(('wall','roof')): o.visible_shadow=False
    m=10; bags={True:([],[]),False:([],[])}; side=(cell[1]==0,cell[0]==N-1,cell[1]==N-1,cell[0]==0); low,high=cell[2]==0,cell[2]==N-1
    def rod(a,b,out):
        V,F=bags[bool(out)]; rr=r if out else r*.6
        a,b=Vector(a),Vector(b); u=(b-a).normalized(); x=u.orthogonal().normalized(); y=u.cross(x); n=len(V)
        for p in(a,b):
            for t in range(m): V.append(p+(x*math.cos(2*math.pi*t/m)+y*math.sin(2*math.pi*t/m))*rr)
        F.extend((n+t,n+(t+1)%m,n+m+(t+1)%m,n+m+t) for t in range(m))
    for k in range(4): j=(k+1)%4; rod(lo[k],lo[j],side[k] or low and False); rod(hi[k],hi[j],side[k] or high); rod(lo[k],hi[k],side[k] or side[k-1])
    for q_,p in enumerate(lo+hi):   # round corners
        k=q_%4; out=side[k] or side[k-1] or (q_>3 and high)
        if not out: continue
        V,F=bags[True]; n=len(V); R_=5; T_=10
        for a in range(R_+1):
            for t in range(T_): f=math.pi*a/R_; g_=2*math.pi*t/T_; V.append(Vector(p)+Vector((math.sin(f)*math.cos(g_),math.sin(f)*math.sin(g_),math.cos(f)))*r)
        F.extend((n+a*T_+t,n+a*T_+(t+1)%T_,n+(a+1)*T_+(t+1)%T_,n+(a+1)*T_+t) for a in range(R_) for t in range(T_))
    for o_,mt in((True,mats[2]),(False,mats[3])):
        V,F=bags[o_]
        if V: build('edge',V,F,mt).visible_shadow=False
T=N-1
D=(1,0,1); ways=[(0,0,1),(1,0,0),(1,0,1),(0,0,-1)]
# Black stands in light cubes where it can, White mostly in dark ones, so every piece shows up
W_=[('crystal-dragon',0,0,1,(1,-.25,0)),('rook',2,0,0,None),('king',T,2,0,None),('pawn',T,1,1,None),('queen',0,0,0,None),('octopus',T,3,1,(.9,-1,0)),('pawn',T,0,2,None),('knight',T,3,0,(-.2,-1,0))]
B_=[('dragon',*D,(.22,-1,0)),('cobra',0,0,2,(.35,-1,0)),('king',2,1,3,None),('queen',T,2,3,None),('pawn',T,1,2,None),('pawn',1,2,3,None),('lich',T,3,2,(.8,-1,0)),('rook',0,1,3,None)]
occ={x[1:4] for x in W_+B_}; assert len(occ)==len(W_+B_)
lit=[]
for d in ways:
    p=D
    while True:
        p=tuple(a+b for a,b in zip(p,d))
        if not all(0<=v<N for v in p) or p in occ: break
        lit.append(p)
print('lit',lit)
for x in range(N):
    for y in range(N):
        for z in range(N):
            c=(x,y,z); outer=y==0 or x==T or z==T; cubelet(at(*c),MAT[('lit ' if c in lit else '')+('dark' if (x+y+z)%2 else 'light')],outer,c)
dots([(at(*p),(0,0,1)) for p in lit],r=.24,power=2.2)
SZ=.86
for n,x,y,z,f in W_: put(n,'white',at(x,y,z)+Vector((0,0,.0)),f or (.4,-1,0),foot=.62,size=SZ)
for n,x,y,z,f in B_: put(n,'black',at(x,y,z)+Vector((0,0,.0)),f or (.4,-1,0),foot=.62,size=.91 if n=='dragon' else SZ)
H=N*P/2; sq=lambda h0,m,z:[(-h0+m,-h0+m,z),(h0-m,-h0+m,z),(h0-m,h0-m,z),(-h0+m,h0-m,z)]
prism(lambda m,z:sq(H+.30,m,z),.09,.30,M['frame'],.05); prism(lambda m,z:sq(H+.16,m,z),0,.12,M['frame'],.03)
AZ=float(os.environ.get('AZ',28)); EL=float(os.environ.get('EL',14)); a=math.radians(AZ); el=math.radians(EL)
room(M,0,dirn=(-math.sin(a),math.cos(a)),back=17,hz=6.5,spread=.9); lights(az=AZ,span=8)
R=lambda x,y:(x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a))
for x,pw in((-6.5,150),(5,110)): area((*R(x,-9),5.5),(0,0,4),3,pw,(.97,.98,1),sy=5)
p=at(*D); area((p.x-1.6,p.y-6,p.z+1.6),(p.x,p.y,p.z+.9),1.0,130,(.95,.97,1)); area((*R(-2,-11),2.0),(0,0,4.5),4,150,(.95,.97,1),sy=3)
lk=(0,0,Z0+N*P/2-.35); d=52
camera((d*math.sin(a)*math.cos(el),-d*math.cos(a)*math.cos(el),lk[2]+d*math.sin(el)),lk,lens=float(os.environ.get('LENS',122))); shoot()
