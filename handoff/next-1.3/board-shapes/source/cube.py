# Glass cube: four 5 by 5 glass boards stacked straight above each other, held by four slim posts.
from boards import *
s=reset(); s.cycles.transparent_max_bounces=48; M=colors(); world(.5)
N=5; C=1.38; L=4; DZ=float(os.environ.get('DZ',1.92)); HW=N*C/2; Z0=.55; ACTIVE=1
EDGE=[(.30,.78,.64),(.34,.66,.88),(.46,.52,.95),(.72,.48,.92)]   # each board's edge has its own soft color, mint at the bottom to lavender at the top
def at(l,c,r): return Vector(((c-2)*C,(r-2)*C,Z0+l*DZ))
def pane(name,tint,frost,white,lit=0.,litcol=(1,1,1)):
    """thin glass: see-through and tinted, partly frosted, with a sharp reflection that grows toward grazing angles"""
    g=G(name); tr=g.n('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(*tint,1)
    d=g.n('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(*white,1); tl=g.n('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=(*white,1)
    a=g.n('ShaderNodeMixShader'); a.inputs[0].default_value=.5; g.l(d.outputs[0],a.inputs[1]); g.l(tl.outputs[0],a.inputs[2]); body=a.outputs[0]
    if lit:
        e=g.n('ShaderNodeEmission'); e.inputs[0].default_value=(*litcol,1); e.inputs[1].default_value=lit; q=g.n('ShaderNodeAddShader'); g.l(body,q.inputs[0]); g.l(e.outputs[0],q.inputs[1]); body=q.outputs[0]
    m=g.n('ShaderNodeMixShader'); m.inputs[0].default_value=frost; g.l(tr.outputs[0],m.inputs[1]); g.l(body,m.inputs[2])
    gl=g.n('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=.10; fr=g.n('ShaderNodeFresnel'); fr.inputs[0].default_value=1.25
    o=g.n('ShaderNodeMixShader'); g.l(fr.outputs[0],o.inputs[0]); g.l(m.outputs[0],o.inputs[1]); g.l(gl.outputs[0],o.inputs[2]); g.l(o.outputs[0],g.out.inputs[0]); return g.m
def shine(name,col,power,see=0.):
    g=G(name); e=g.n('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=power
    if see: t=g.n('ShaderNodeBsdfTransparent'); m=g.n('ShaderNodeMixShader'); m.inputs[0].default_value=1-see; g.l(t.outputs[0],m.inputs[1]); g.l(e.outputs[0],m.inputs[2]); g.l(m.outputs[0],g.out.inputs[0])
    else: g.l(e.outputs[0],g.out.inputs[0])
    return g.m
sq=lambda c,h0,m,h:[(c.x-h0+m,c.y-h0+m,c.z+h),(c.x+h0-m,c.y-h0+m,c.z+h),(c.x+h0-m,c.y+h0-m,c.z+h),(c.x-h0+m,c.y+h0-m,c.z+h)]
def rod(a,b,r,mat,n=20,name='rod'):
    a,b=Vector(a),Vector(b); u=(b-a).normalized(); x=u.orthogonal().normalized(); y=u.cross(x)
    V=[p+(x*math.cos(2*math.pi*k/n)+y*math.sin(2*math.pi*k/n))*r for p in(a,b) for k in range(n)]
    return build(name,V,[(k,(k+1)%n,n+(k+1)%n,n+k) for k in range(n)]+[tuple(range(n)),tuple(range(n,2*n))],mat)
for l in range(L):
    on=l==ACTIVE; e=EDGE[l]
    light=pane('light%d'%l,(.90,.94,.96),.34 if on else .22,(.80,.86,.90),.22 if on else .03,e)
    dark=pane('dark%d'%l,(.42,.74,.64) if on else (.55,.82,.74),.24 if on else .09,(.05,.26,.19),.12 if on else .0,(.10,.42,.32))
    rim=pane('rim%d'%l,(.80,.90,.92),.12,(.6,.7,.75)); edge=shine('edge%d'%l,e,1.5 if on else .75)
    for c in range(N):
        for r in range(N): q=at(l,c,r); poly(lambda m,h:sq(q,C/2,m,h),dark if (c+r+l)%2==0 else light,t=.05,gap=.010)
    q=at(l,2,2)  # a bright polished edge all round each board
    for a,b in(((-1,-1),(1,-1)),((1,-1),(1,1)),((1,1),(-1,1)),((-1,1),(-1,-1))):
        k=HW+.045; rod((a[0]*k,a[1]*k,q.z-.03),(b[0]*k,b[1]*k,q.z-.03),.032,edge,name='edge')
steel=metal('steel',(.62,.60,.58),.22); top=Z0+L*DZ-.05; k=HW+.13
for x in(-k,k):
    for y in(-k,k):
        rod((x,y,.30),(x,y,top),.055,steel,name='post')
        for l in range(L): lathe([(.055,-.07),(.095,-.07),(.105,-.03),(.095,.01),(.055,.01)],steel,28,'clip',(x,y,Z0+l*DZ-.0))
for a,b in(((-k,-k),(k,-k)),((k,-k),(k,k)),((k,k),(-k,k)),((-k,k),(-k,-k))): rod((*a,top),(*b,top),.045,steel,name='toprail')
for x in(-k,k):
    for y in(-k,k): bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=14,radius=.09,location=(x,y,top)); o=bpy.context.object; o.name='ball'; o.data.materials.append(steel); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
base=Vector((0,0,0)); prism(lambda m,z:sq(base,HW+.42,m,z),.10,.32,M['frame'],.05); prism(lambda m,z:sq(base,HW+.30,m,z),0,.12,M['frame'],.03)
W_=[('king',0,4,2),('queen',0,0,0),('rook',0,3,0),('pawn',0,1,3),('crystal-dragon',1,0,0),('pawn',1,3,1),('octopus',2,0,0),('pawn',2,4,3)]
B_=[('dragon',1,2,0),('king',3,1,3),('queen',3,2,4),('cobra',3,1,0),('pawn',3,3,1),('pawn',2,3,0),('lich',1,4,2)]
occ=[x[1:] for x in W_+B_]; assert len(occ)==len(set(occ))
D=(1,2,0); ways=[(1,0,0),(-1,0,0),(1,1,1),(1,-1,1),(-1,-1,1)]; ds=[]; line=shine('beam',(.62,.66,1.),1.6,.45)
for dl,dc,dr in ways:
    p=D; end=None
    while True:
        p=(p[0]+dl,p[1]+dc,p[2]+dr)
        if not(0<=p[0]<L and 0<=p[1]<N and 0<=p[2]<N) or p in occ: break
        ds.append(p); end=p
    if end: rod(at(*D)+Vector((0,0,.02)),at(*end)+Vector((0,0,.04)),.028,line,12,'dot beam')
print('dots',ds); dots([(at(*p),(0,0,1)) for p in ds],r=.19,power=1.8)
SZ=.90
for n,*q in W_: put(n,'white',at(*q),(1,.2,0) if n=='crystal-dragon' else (0,1,0),foot=.46,size=SZ)
for n,*q in B_: put(n,'black',at(*q),(0,-1,0),foot=.5,size=.84 if n=='dragon' else SZ)
AZ=float(os.environ.get('AZ',26)); EL=float(os.environ.get('EL',8)); a=math.radians(AZ); el=math.radians(EL)
room(M,0,dirn=(-math.sin(a),math.cos(a)),back=17,hz=6.5,spread=.9); lights(az=AZ,span=7)
for l in range(L):  # a little light inside, so the lower boards are not darker than the top
    z=Z0+(l+.8)*DZ; R=lambda x,y:(x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a)); area((*R(-6.5,-5),z),(0,0,z-.5),1.6,75,(1,.97,.94),sy=1.2)
p=at(1,2,0); area((p.x-1.0,p.y-5.5,p.z+1.1),(p.x,p.y,p.z+1.0),.9,95,(.95,.97,1))  # a little light on the dragon's face
lk=(0,0,Z0+L*DZ/2-.15); d=30
camera((d*math.sin(a)*math.cos(el),-d*math.cos(a)*math.cos(el),lk[2]+d*math.sin(el)),lk,lens=float(os.environ.get('LENS',76)),shift=(-.008,-.01)); shoot()
