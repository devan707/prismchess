# One small model for each quest, standing on the country. python3 stops.py <which> out.png pixels samples
from base import *
which,PATH,PX,SPP=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); s=reset(); R=random.Random(3)
STONE=stone('stone',(.10,.11,.135),(.24,.255,.29)); ROOF=stone('roof',(.05,.055,.085),(.10,.105,.16)); DARK=stone('darkstone',(.045,.05,.065),(.12,.13,.155)); IRON=stone('iron',(.03,.03,.035),(.08,.08,.09),(.3,.5),.1)
WARM=emit('warm',(1.,.52,.16),9.); 
def crag(rx,ry,h,seed,mat,M=Matrix(),top=.72,cut=26,rough=.10):
    """a rock with a flat enough top, cut by planes"""
    q=np.random.RandomState(seed); b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=5,radius=1)
    D=[]
    for _ in range(cut):
        a=q.uniform(0,2*math.pi); t=q.uniform(-.1,.55); D.append((np.array((math.cos(a)*math.cos(t),math.sin(a)*math.cos(t),math.sin(t))),q.uniform(.70,.93)))
    ph=q.uniform(0,6,6)
    for v in b.verts:
        w=np.array(v.co)
        for a,c in D:
            t=w@a
            if t>c: w=w-a*(t-c)
        w[2]=min(w[2],top+.04*math.sin(3*w[0]+ph[0])*math.cos(3*w[1]+ph[1]))
        n=math.sin(7*w[0]+ph[2])*math.sin(8*w[1]+ph[3])*math.sin(6*w[2]+ph[4]); w=w*(1+rough*.35*n); v.co=(w[0]*rx,w[1]*ry,w[2]*h)
    me=bpy.data.meshes.new('crag'); b.to_mesh(me); b.free(); return link(me,'crag',mat,M,24)
def blocks(w,h,d,mat,M,bw=.20,bh=.10,skip=lambda x,z:False):
    """a wall of laid stones, front face at y=0 looking to -y"""
    z=0;r=0
    while z<h-1e-4:
        x=-w/2; first=True
        while x<w/2-1e-4:
            q=bw*R.choice((.8,1,1.2)); q=q*.5 if first and r%2 else q; first=False; q=min(q,w/2-x); 
            if w/2-x-q<bw*.35: q=w/2-x
            if not skip(x+q/2,z+bh/2): box(q-.008,d,bh-.008,mat,M@T(x+q/2,d/2+R.uniform(-.008,.008),z+bh/2),.010,'block')
            x+=q
        z+=bh;r+=1
def merlons(w,d,M,mat,n=None):
    n=n or max(2,round(w/.17))
    for i in range(n): box(w/n*.58,d,.10,mat,M@T(-w/2+w/n*(i+.5),d/2,.05),.012,'merlon')
def rook(x,y,z,h,r,mat=None,lit=None):
    """a tower with the shape of the chess piece"""
    mat=mat or STONE; n=int((h-.0)/.12)
    lathe([(r*1.35,0),(r*1.35,.05),(r*1.18,.09),(r*1.10,.13),(r,.20)],mat,M=T(x,y,z))
    k=0; zz=.20
    while zz<h-1e-4:
        q=min(.12,h-zz); lathe([(r*.985,0),(r,.008),(r,q-.008),(r*.985,q)],mat,28,T(x,y,z+zz)); zz+=q
    lathe([(r,0),(r*1.10,.03),(r*1.32,.10),(r*1.36,.13),(r*1.36,.20),(r*1.05,.20),(r*1.05,.12)],mat,M=T(x,y,z+h))
    for i in range(8):
        a=2*math.pi*(i+.5)/8; box(r*.20,r*.62,.11,mat,T(x+math.cos(a)*r*1.21,y+math.sin(a)*r*1.21,z+h+.25)@Rot(math.degrees(a),'Z'),.012,'merlon')
    if lit:
        for a,zz in lit: window(T(x,y,z)@Rot(a,'Z')@T(0,-r-.002,zz),.055,.13)
def archshape(w,h,d,mat,M,n=14):
    pts=[(-w/2,0),(w/2,0)]+[(w/2*math.cos(t),h-w/2+w/2*math.sin(t)) for t in np.linspace(0,math.pi,n)]
    V=[(x,-d/2,z) for x,z in pts]+[(x,d/2,z) for x,z in pts]; m=len(pts); F=[tuple(range(m)),tuple(reversed(range(m,2*m)))]+[(i,i+m,(i+1)%m+m,(i+1)%m) for i in range(m)]
    me=bpy.data.meshes.new('arch'); me.from_pydata(V,[],F); return link(me,'arch',mat,M)
def ring(w,h,M,mat,d=.10,t=.07,n=9):
    """cut stones around an arched opening"""
    r=w/2+t/2
    for i in range(n):
        a=math.pi*(i+.5)/n; box(t,d,math.pi*r/n*.96,mat,M@T(math.cos(a)*r,0,h-w/2+math.sin(a)*r)@Rot(-math.degrees(a),'Y'),.010,'voussoir')
    k=max(1,round((h-w/2)/.10))
    for sx in(-1,1):
        for i in range(k): box(t*(1.15 if i%2 else 1),d,(h-w/2)/k*.96,mat,M@T(sx*r,0,(h-w/2)/k*(i+.5)),.010,'jamb')
def window(M,w,h,bars=True,mat=WARM):
    archshape(w,h,.01,mat,M@T(0,-.004,0))
    if bars:
        for k in(-1,0,1): box(.007,.007,h,IRON,M@T(k*w*.28,-.014,h/2),0,'bar')
        box(w,.007,.007,IRON,M@T(0,-.014,h*.45),0,'bar')
def flag(x,y,z,h=.42,col=(.30,.12,.42)):
    lathe([(.010,0),(.008,h),(.016,h+.01),(.002,h+.04)],IRON,8,T(x,y,z)); g=G('cloth'+str(x)); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); p.inputs['Base Color'].default_value=(*col,1); pset(p,Roughness=.7,Emission_Strength=.12); p.inputs['Emission Color'].default_value=(*col,1)
    V=[];F=[];n=10
    for i in range(n+1):
        u=i/n; w=.030*math.sin(u*7)*u
        for v in(0,1): V.append((x+.01+u*.26,y+w,z+h-.02-v*.15*(1-.0*u)-(.0 if v==0 else 0)+(.075*(1-v*2)*-1 if i==n and False else 0)))
    for i in range(n): F.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new('flag'); me.from_pydata(V,[],F); link(me,'flag',g.m,smooth=180)
if which=='the-escape':
    crag(1.62,1.22,.62,4,DARK,T(0,.25,0),top=.66); Z=.40
    W=1.36
    gate=lambda x,z: abs(x)<.17 and z<.36
    blocks(W,.56,.13,STONE,T(0,-.42,Z),skip=gate); merlons(W,.13,T(0,-.42,Z+.56),STONE)
    ring(.30,.40,T(0,-.42,Z),STONE,.16); archshape(.30,.40,.01,WARM,T(0,-.33,Z)); 
    for k in range(-2,3): box(.014,.014,.40,IRON,T(k*.058,-.40,Z+.20),0,'bar')
    for zz in(.10,.21,.31): box(.29,.012,.014,IRON,T(0,-.405,Z+zz),0,'bar')
    for sx in(-1,1):
        for zz,q in((.25,1),): window(T(sx*.43,-.425,Z+zz),.10,.16)
    for sx in(-1,1): blocks(1.0,.56,.13,STONE,T(sx*(W/2+.0),.08,Z)@Rot(90*sx,'Z')); 
    # the keep, where the cells are
    blocks(.86,1.16,.5,STONE,T(0,.18,Z)); merlons(.90,.12,T(0,.14,Z+1.16),STONE,5)
    for sx in(-1,1): blocks(.5,1.16,.10,STONE,T(sx*.43,.43,Z)@Rot(90*sx,'Z')); merlons(.5,.12,T(sx*.47,.43,Z+1.16)@Rot(90*sx,'Z'),STONE,3)
    for a in(-.25,0,.25):
        for zz in(.66,.90): window(T(a,.178,Z+zz),.085,.15,mat=WARM if (a,zz) in((-.25,.66),(0,.90),(.25,.66)) else IRON)
    rook(-W/2,-.36,Z,.74,.20,lit=[(-8,.42)]); rook(W/2,-.36,Z,.74,.20,lit=[(8,.42)]); rook(-.52,.62,Z,1.36,.21,lit=[(-6,.98)]); rook(.52,.62,Z,1.10,.19)
    flag(-.52,.62,Z+1.6)
    # the way down
    for k in range(5): box(.46-.0*k,.12,.09,STONE,T(0,-.52-.115*k,Z-.02-.085*k),.012,'step')
    point((0,-.62,Z+.22),5,(1.,.56,.22)); point((-.0,-.1,Z+.5),4,(1.,.56,.22)); point((-.43,-.55,Z+.35),.9,(1.,.56,.22)); point((.43,-.55,Z+.35),.9,(1.,.56,.22))
    cv=.72; win=(3.6,3.4)
if which=='dungeon-raid':
    # a black hill with the Lich King's head cut from it, and the door under it
    crag(1.75,1.15,1.15,9,DARK,T(0,.75,0),top=.80,rough=.16); crag(1.1,.95,2.0,21,DARK,T(-.55,1.15,0),top=.95,rough=.2); crag(1.0,.9,1.75,33,DARK,T(.75,1.20,0),top=.95,rough=.2); crag(.75,.62,1.0,40,DARK,T(-1.35,.55,0),top=.95,rough=.2); crag(.7,.55,.8,41,DARK,T(1.42,.42,0),top=.95,rough=.2)
    crag(1.35,.7,.34,15,DARK,T(0,-.12,0),top=.6)
    me,r,_=mesh('lich','black'); me.materials.clear(); me.materials.append(stone('carved',(.10,.105,.13),(.22,.23,.27),(.4,.6),.15,6)); o=link(me,'lich',None,T(0,.30,.30)@Matrix.Scale(1.12,4))
    ez=emit('eyes',(.16,.50,1.),16.)
    for sx in(-1,1):
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=.036); me=bpy.data.meshes.new('eye'); b.to_mesh(me); b.free(); link(me,'eye',ez,o.matrix_world@T(sx*.165,-.30,1.02))
    box(.78,.30,.74,DARK,T(0,.02,.52),.03); GOLD=emit('gold',(1.,.60,.18),10.)
    archshape(.40,.56,.01,GOLD,T(0,-.135,.18)); ring(.40,.56,T(0,-.17,.18),STONE,.16,.09,9)
    for sx in(-1,1):
        rook(sx*.52,-.22,.14,.50,.10)
    for k in range(5): box(.62,.13,.10,STONE,T(0,-.30-.125*k,.12-.075*k),.012,'step')
    point((0,-.42,.45),6,(1.,.62,.24)); point((-.52,-.5,.75),1.2,(.45,.55,1.)); point((.52,-.5,.75),1.2,(.45,.55,1.)); point((0,-.55,1.55),5,(.35,.55,1.),.3)
    cv=.90; win=(4.2,3.7)
def tree(x,y,z,h,seed=0):
    q=random.Random(seed); lathe([(.030*h,0),(.022*h,.3*h)],WOOD,10,T(x,y,z))
    n=5
    for i in range(n):
        zz=.16*h+i*.165*h; r=.27*h*(1-i/n*.82); k=11; V=[(0,0,.30*h)];F=[]
        for j in range(k*2):
            a=math.pi*j/k+q.random()*.1; rr=r*(1 if j%2 else .72)*q.uniform(.9,1.1); V.append((math.cos(a)*rr,math.sin(a)*rr,(-.03*h if j%2 else .015*h)))
        for j in range(k*2): F.append((0,1+j,1+(j+1)%(k*2)))
        me=bpy.data.meshes.new('fir'); me.from_pydata(V,[],F); link(me,'fir',LEAF,T(x,y,z+zz)@Rot(q.uniform(0,360),'Z'))
def torch(x,y,z,h=.42):
    lathe([(.018,0),(.022,h)],WOOD,10,T(x,y,z)); lathe([(.026,h),(.042,h+.07),(.030,h+.08)],IRON,12,T(x,y,z))
    lathe([(.030,h+.07),(.040,h+.11),(.020,h+.19),(.002,h+.25)],emit('flame'+str(x)+str(y),(1.,.50,.13),14.),12,T(x,y,z)); point((x,y-.08,z+h+.16),3.2,(1.,.55,.2),.05)
WOOD=stone('wood',(.05,.032,.02),(.11,.07,.042),(.6,.9),.4,9); LEAF=stone('leaf',(.012,.030,.030),(.035,.070,.062),(.6,.9),.3,7)
WATER=stone('water',(.02,.07,.10),(.05,.15,.20),(.05,.15),.25,3)
if which=='the-road':
    # an old stone bridge over the river, firs on both banks, and a torch at its near end
    crag(1.75,.80,.40,4,DARK,T(0,-.72,-.02),top=.62); crag(1.65,.72,.52,12,DARK,T(0,1.12,-.02),top=.62)
    lathe([(1.0,0),(1.02,.02),(1.0,.05)],WATER,48,T(0,.22,.05)@Matrix.Diagonal((1.72,.72,1.,1.)))
    n=13; L=1.75; W=.52
    rise=lambda u:.25+.26*math.sin(math.pi*u)
    for i in range(n):
        u=(i+.5)/n; y=-.62+u*L; a=math.degrees(math.atan2(rise(min(1,u+.04))-rise(max(0,u-.04)),L*.08))
        for k in(-1,0,1): box(W/3-.012,L/n-.010,.10,STONE,T(k*W/3,y,rise(u)+R.uniform(-.008,.008))@Rot(a,'X'),.012,'slab')
        for sx in(-1,1):
            box(.10,L/n-.008,.13,STONE,T(sx*(W/2+.05),y,rise(u)+.07)@Rot(a,'X'),.014,'rail')
    for sx in(-1,1):
        for k in range(9):
            t=math.pi*(k+.5)/9; box(.12,.13,.13,STONE,T(sx*(W/2-.02),.24+math.cos(t)*.52,.04+math.sin(t)*.34)@Rot(math.degrees(t)-90,'X'),.012,'voussoir')
        rook(sx*(W/2+.12),-.70,.20,.24,.085); rook(sx*(W/2+.12),1.20,.24,.24,.085)
    torch(-.62,-.98,.20,.40); torch(.62,1.30,.28,.36)
    for x,y,h,q in((-1.18,-.62,1.05,1),(-.92,-1.0,.72,2),(1.12,-.66,1.18,3),(1.30,-.98,.66,4),(-1.08,1.12,1.25,5),(-.70,1.38,.95,6),(.98,1.36,1.15,7),(1.28,1.02,.9,8),(-1.32,.90,.8,9)): tree(x,y,.18 if y<0 else .24,h,q)
    # two pairs of eyes under the trees
    ez=emit('eyes',(1.,.10,.05),14.)
    for x,y,z in((1.16,-.98,.33),(-1.34,-.98,.31)):
        for sx in(-1,1):
            b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=.017); me=bpy.data.meshes.new('eye'); b.to_mesh(me); b.free(); link(me,'eye',ez,T(x+sx*.040,y,z))
    for k in range(3): box(.50,.14,.08,STONE,T(0,-1.06-.13*k,.17-.065*k),.012,'step')
    cv=.56; win=(3.8,3.4)
if which=='the-gate':
    # a cliff with a barred gate in it, helmets stuck on spears in front
    crag(1.55,.95,1.85,9,DARK,T(-.15,1.05,0),top=.90,rough=.18); crag(.90,.8,1.45,33,DARK,T(.98,.95,0),top=.92,rough=.2); crag(.85,.8,1.25,21,DARK,T(-1.02,.80,0),top=.92,rough=.2); crag(1.55,.85,.34,15,DARK,T(0,-.25,0),top=.6)
    Z=.17; gate=lambda x,z: abs(x)<.36 and z<.62+.30*math.sqrt(max(0,1-(x/.36)**2))
    blocks(1.35,1.18,.30,STONE,T(0,.02,Z),.22,.115,gate); merlons(1.40,.30,T(0,.02,Z+1.18),STONE,6)
    ring(.72,.96,T(0,.0,Z),STONE,.20,.12,13)
    archshape(.72,.96,.01,emit('cold',(.10,.32,.62),1.5),T(0,.22,Z)); 
    for k in range(-3,4): box(.030,.030,.96-.05*abs(k),IRON,T(k*.098,.09,Z+.48-.02*abs(k)),.006,'bar')
    for zz in(.20,.44,.68): box(.70,.026,.030,IRON,T(0,.075,Z+zz),.005,'bar')
    rook(-.86,.02,Z,1.22,.20,lit=[(-6,.80)]); rook(.86,.02,Z,1.22,.20,lit=[(6,.80)])
    for i,x in enumerate((-.19,0,.19)):
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=3,radius=.040); me=bpy.data.meshes.new('lamp'); b.to_mesh(me); b.free(); link(me,'lamp',emit('l'+str(i),(1.,.62,.2),12. if i==0 else .25),T(x,-.02,Z+1.09))
    BONE=stone('bone',(.38,.37,.33),(.62,.60,.54),(.5,.8),.25,9)
    for x,y,q in((-.62,-.50,1),(.66,-.56,2),(.98,-.30,3),(-1.0,-.28,4)):
        lathe([(.012,0),(.012,.46)],WOOD,8,T(x,y,.16)@Rot(6 if q%2 else -7,'Y'))
        o=Matrix.Scale(.95,4); lathe([(.075,0),(.082,.05),(.070,.11),(.036,.155),(.002,.17)],IRON,16,T(x+(.045 if q%2 else -.05),y,.56)@Rot(6 if q%2 else -7,'Y'))
    for x,y in((-.34,-.72),(.30,-.66)):
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=3,radius=.065); me=bpy.data.meshes.new('skull'); b.to_mesh(me); b.free(); link(me,'skull',BONE,T(x,y,.24),smooth=180)
        box(.075,.06,.05,BONE,T(x,y-.03,.195),.015,'jaw')
        for sx in(-1,1):
            b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=.018); me=bpy.data.meshes.new('eye'); b.to_mesh(me); b.free(); link(me,'eye',IRON,T(x+sx*.024,y-.058,.245))
        box(.20,.026,.026,BONE,T(x,y+.02,.18)@Rot(24,'Z'),.010,'bone'); box(.20,.026,.026,BONE,T(x,y+.02,.18)@Rot(-28,'Z'),.010,'bone')
    for k in range(4): box(.80,.14,.09,STONE,T(0,-.66-.135*k,.14-.07*k),.012,'step')
    point((0,-.35,.62),3.5,(.45,.62,1.)); point((-.19,-.18,Z+1.05),1.2,(1.,.62,.24)); point((0,-.45,1.4),4,(.35,.5,1.),.3)
    cv=.80; win=(4.4,3.6)
if which=='campfire':
    crag(.95,.72,.16,8,DARK,T(0,0,-.01),top=.7)
    for i in range(9):
        a=2*math.pi*i/9; crag(.075,.065,.10,50+i,STONE,T(math.cos(a)*.27,math.sin(a)*.25,.12),top=.85)
    for i in range(5):
        a=72*i+10; o=lathe([(.030,-.19),(.034,0),(.028,.19)],WOOD,10,T(0,0,.20)@Rot(a,'Z')@T(.07,0,0)@Rot(58,'Y'))
    for i,(x,y,h,r,c) in enumerate(((0,0,.50,.105,(1.,.42,.09)),(.07,-.03,.34,.070,(1.,.55,.14)),(-.075,-.02,.30,.065,(1.,.50,.12)),(0,-.06,.24,.055,(1.,.80,.40)))):
        lathe([(r*.55,0),(r,.16*h),(r*.86,.36*h),(r*.45,.66*h),(.003,h)],emit('fire'+str(i),c,12.),14,T(x,y,.17)@Rot((-6,9,-10,3)[i],'Y'))
    for x,y,a in((-.62,.12,70),(.60,.16,-72),(.02,.52,4)): lathe([(.070,-.26),(.075,0),(.068,.26)],WOOD,14,T(x,y,.17)@Rot(a,'Z')@Rot(90,'Y'))
    point((0,-.10,.50),11,(1.,.55,.2),.12); point((0,.12,.42),6,(1.,.52,.18),.1)
    cv=.20; win=(2.1,1.5)
moon(5.2,.6); ortho(0,cv,win[0],win[1],PX); out(PATH,SPP,True,.2 if which in ('the-escape','the-road','campfire') else .45)
