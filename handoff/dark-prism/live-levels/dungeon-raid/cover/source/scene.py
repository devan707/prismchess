# Dungeon Raid cover: the hall, the chest, the three heroes and the Lich King. Blender (bpy) Cycles.
import sys, os, random, math; sys.path.insert(0,'/mnt/project-files/prism-chess-1.3/board-shapes/source')
from lib import *
import numpy as np, bmesh
E=lambda k,d: type(d)(os.environ.get(k,d)) if not isinstance(d,tuple) else tuple(float(x) for x in os.environ[k].split(',')) if k in os.environ else d
R=random.Random(7)
s=reset(); C=s.cycles
def link(me,name,mat,M=Matrix(),smooth=None):
    if mat: me.materials.clear(); me.materials.append(mat)
    if smooth is not None:
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.matrix_world=M; return o
_box={}
def box(sx,sy,sz,mat,M=Matrix(),bev=.02,name='box',seg=2):
    k=(round(sx,3),round(sy,3),round(sz,3),bev,mat.name)
    if k not in _box:
        me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(sx,sy,sz),verts=b.verts)
        if bev: bmesh.ops.bevel(b,geom=b.edges[:],offset=bev,segments=seg,affect='EDGES',profile=.6)
        b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(40)); me.materials.append(mat); _box[k]=me
    return link(_box[k],name,None,M)
T=lambda x,y,z:Matrix.Translation((x,y,z))
Rot=lambda a,ax:Matrix.Rotation(math.radians(a),4,ax)
def lathe(prof,mat,n=48,M=Matrix(),name='turned',smooth=35):
    V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)]
    F=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]+[tuple(range((len(prof)-1)*n,len(prof)*n)),tuple(reversed(range(n)))]
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); return link(me,name,mat,M,smooth)
def rock(name,a,b,rough=(.35,.75),bump=.35,scale=2.2,wet=0.):
    """old stone: soft stains, pits and chips; world position so no two blocks match"""
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); ge=g.n('ShaderNodeNewGeometry')
    n1=g.n('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=scale*.5; n1.inputs['Detail'].default_value=8; n1.inputs['Roughness'].default_value=.62; g.l(ge.outputs['Position'],n1.inputs['Vector'])
    oi=g.n('ShaderNodeObjectInfo'); c=g.ramp(n1.outputs[0],[(.3,a),(.72,b)]); v=g.ramp(oi.outputs['Random'],[(0,(.62,.62,.62)),(1,(1.,1.,1.))]); c=g.mix(c,v,1.,'MULTIPLY'); g.l(c,p.inputs['Base Color'])
    n2=g.n('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=scale*4; n2.inputs['Detail'].default_value=9; n2.inputs['Roughness'].default_value=.7; g.l(ge.outputs['Position'],n2.inputs['Vector'])
    vo=g.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=scale*.8; g.l(ge.outputs['Position'],vo.inputs['Vector']); cr=g.ramp(vo.outputs[0],[(0,(0,0,0)),(.02,(1,1,1))])
    m=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(n2.outputs[0],m.inputs[0]); m.inputs[1].default_value=.8; g.l(cr,m.inputs[2])
    bu=g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump; bu.inputs['Distance'].default_value=.03; g.l(m.outputs[0],bu.inputs['Height']); g.l(bu.outputs[0],p.inputs['Normal'])
    r=g.ramp(n1.outputs[0],[(.35,(rough[0],)*3),(.65,(rough[1],)*3)]); g.l(r,p.inputs['Roughness']); 
    if wet: pset(p,Coat_Weight=wet,Coat_Roughness=.12)
    return g.m
def metal(name,col,rough,bump=0):
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); p.inputs['Base Color'].default_value=(*col,1); pset(p,Metallic=1.,Roughness=rough)
    if bump:
        co=g.n('ShaderNodeNewGeometry'); n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=14; n.inputs['Detail'].default_value=6; g.l(co.outputs['Position'],n.inputs['Vector']); b=g.n('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.02; g.l(n.outputs[0],b.inputs['Height']); g.l(b.outputs[0],p.inputs['Normal'])
    return g.m
def emit(name,col,k):
    g=G(name); e=g.n('ShaderNodeEmission'); g.l(e.outputs[0],g.out.inputs[0]); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=k; return g.m
STONE=rock('stone',(.018,.022,.030),(.062,.070,.084)); DARK=rock('tile dark',(.012,.016,.020),(.035,.042,.048),(.16,.42),.12,1.6,.5); LIGHT=rock('tile light',(.13,.14,.145),(.25,.255,.25),(.18,.45),.12,1.6,.5)
GOLD=metal('gold',(1.,.66,.22),.24); IRON=metal('iron',(.20,.20,.22),.38,.4); STEEL=metal('steel',(.62,.65,.70),.24,.12)
# ---- floor: a chess board that runs the whole hall
Y1=E('Y1',12.); HW=E('HW',3.6)
for i in range(-4,4):
    for j in range(-9,17):
        box(.985,.985,.3,DARK if (i+j)%2 else LIGHT,T(i+.5,j+.5,-.15+R.uniform(-.006,.006))@Rot(R.uniform(-.25,.25),'X')@Rot(R.uniform(-.25,.25),'Y'),.02,'tile')
# ---- pillars, ribs, walls
ZS=E('ZS',4.3); PH=E('PH',1.)
def pillar(x,y,h=ZS):
    box(1.0,1.0,.22,STONE,T(x,y,.11),.03); box(.86,.86,.18,STONE,T(x,y,.31),.04)
    lathe([(.40,.40),(.45,.43),(.46,.48),(.42,.53),(.36,.55),(.38,.59),(.34,.64),(.31,.66)],STONE,M=T(x,y,0))
    z=.66; k=0
    while z<h-.6:
        d=min(R.uniform(.55,.8),h-.6-z+.001); d=d if h-.6-z-d>.25 else h-.6-z
        lathe([(.285,0),(.30,.015),(.30,d-.015),(.285,d)],STONE,M=T(x+R.uniform(-.006,.006),y,z)@Rot(R.uniform(0,360),'Z'))
        for a in range(4):  # slim shafts in the corners
            q=math.radians(45+90*a); lathe([(.085,0),(.09,.012),(.09,d-.012),(.085,d)],STONE,18,T(x+.31*math.cos(q),y+.31*math.sin(q),z))
        z+=d
    lathe([(.36,0),(.40,.04),(.36,.08),(.36,.14),(.42,.26),(.50,.36),(.50,.40)],STONE,M=T(x,y,h-.6)); box(1.06,1.06,.18,STONE,T(x,y,h-.1),.03)
def arch(xa,xb,y,z0,depth=.6,th=.42,n=9,rise=1.12,axis='x'):
    """pointed arch of cut blocks from (xa) to (xb)"""
    w=xb-xa; r=w*rise*.62+w*.25; r=max(r,w/2*1.02)
    for sgn in(-1,1):
        cx=(xa+r) if sgn<0 else (xb-r); amax=math.acos(max(-1,min(1,(r-w/2)/r)))
        for k in range(n):
            a0,a1=amax*k/n,amax*(k+1)/n; am=(a0+a1)/2; L=r*(a1-a0)
            c=cx-math.cos(am)*(r+th/2) if sgn<0 else cx+math.cos(am)*(r+th/2); z=z0+math.sin(am)*(r+th/2)
            M=(T(c,y,z) if axis=='x' else T(y,c,z)@Rot(90,'Z'))@Rot((am if sgn<0 else -am)*180/math.pi,'Y')
            box(th,depth,round(L*1.04,3)-.012,STONE,M@T(R.uniform(-.012,.012),0,0),.022,'voussoir')
YS=[1.6+3.1*k for k in range(4)]
for y in YS:
    for sx in(-1,1): pillar(sx*HW,y)
    arch(-HW+.3,HW-.3,y,ZS,.62,.46,11)
for a,b in zip(YS,YS[1:]):
    for sx in(-1,1): arch(a+.35,b-.35,sx*HW,ZS,.55,.36,6,axis='y')
def wall(x0,x1,z0,z1,M,bw=1.0,bh=.5):
    """courses of blocks in the plane x,z"""
    z=z0; r=0
    while z<z1:
        x=x0-(bw/2 if r%2 else 0)
        while x<x1:
            w=bw*R.choice((.8,1,1.2)); box(w-.02,.4,bh-.02,STONE,M@T(x+w/2,R.uniform(-.035,.035),z+bh/2),.03,'block'); x+=w
        z+=bh; r+=1
YB=E('YB',14.6)
wall(-8,YB,0,8.5,T(-HW-1.9,0,0)@Rot(90,'Z')); wall(-8,YB,0,8.5,T(HW+1.9,0,0)@Rot(90,'Z'))
WZ,WR=E('WZ',4.7),E('WR',1.75)
def wallhole(M):
    z=0; r=0
    while z<10:
        x=-6-(.5 if r%2 else 0)
        while x<6:
            w=R.choice((.8,1,1.2)); cx,cz=x+w/2,z+.25
            if math.hypot(cx,cz-WZ)>WR+.42: box(w-.02,.4,.48,STONE,M@T(cx,R.uniform(-.035,.035),cz),.03,'block')
            x+=w
        z+=.5; r+=1
wallhole(T(0,YB,0)); 
for i in range(28):
    a=2*math.pi*(i+.5)/28; box(.46,.7,2*math.pi*(WR+.26)/28-.015,STONE,T(math.cos(a)*(WR+.26),YB-.12,WZ+math.sin(a)*(WR+.26))@Rot(-math.degrees(a),'Y'),.03,'window ring')
box(9,.3,9,STONE,T(0,YB+1.1,WZ),0,'behind')
if E('WK',1.)>0:
    g=G('window'); e=g.n('ShaderNodeEmission'); g.l(e.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord'); sp=g.n('ShaderNodeSeparateXYZ'); g.l(co.outputs['Object'],sp.inputs[0])
    n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.55; n.inputs['Detail'].default_value=2; g.l(co.outputs['Object'],n.inputs['Vector'])
    m=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(sp.outputs[0],m.inputs[0]); m.inputs[1].default_value=.22; m.inputs[2].default_value=.0; m2=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(n.outputs[0],m2.inputs[0]); m2.inputs[1].default_value=.9; g.l(m.outputs[0],m2.inputs[2])
    c=g.ramp(m2.outputs[0],[(.05,(.95,.42,.40)),(.27,(.96,.68,.40)),(.46,(.42,.86,.66)),(.68,(.38,.55,.98)),(.92,(.82,.50,.95))],'EASE')
    f=g.n('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=9; f.inputs['Detail'].default_value=8; g.l(co.outputs['Object'],f.inputs['Vector']); fr=g.ramp(f.outputs[0],[(.3,(.45,.45,.45)),(.7,(1,1,1))])
    ln=g.n('ShaderNodeVectorMath',operation='LENGTH'); g.l(co.outputs['Object'],ln.inputs[0]); q=g.n('ShaderNodeMath',operation='DIVIDE'); g.l(ln.outputs['Value'],q.inputs[0]); q.inputs[1].default_value=WR; vg=g.ramp(q.outputs[0],[(0,(1,1,1)),(.55,(.62,.62,.62)),(1,(.10,.10,.12))],'EASE')
    c=g.mix(g.mix(c,(.8,.86,.95),.34),fr,1.,'MULTIPLY'); g.l(g.mix(c,vg,1.,'MULTIPLY'),e.inputs[0]); e.inputs[1].default_value=E('WK',1.)
    me=bpy.data.meshes.new('glass'); N=64; me.from_pydata([(WR*1.05*math.cos(2*math.pi*k/N),0,WR*1.05*math.sin(2*math.pi*k/N)) for k in range(N)],[],[tuple(range(N))]); link(me,'glass',g.m,T(0,YB+.12,WZ))
    for i in range(12): a=360*i/12+15; box(.07,.16,WR*.62,STONE,T(0,YB,WZ)@Rot(a,'Y')@T(0,0,WR*.70),.02,'tracery')
    for rr,nn in((.40,24),(.985,48)):
        for i in range(nn): a=2*math.pi*(i+.5)/nn; box(.08,.16,2*math.pi*WR*rr/nn*1.06,STONE,T(math.cos(a)*WR*rr,YB,WZ+math.sin(a)*WR*rr)@Rot(-math.degrees(a),'Y'),.015,'tracery')

box(14,26,.4,STONE,T(0,4,9.2),0,'roof')
# ---- dais
DY=E('DY',10.4); steps=[(6.0,5.0),(5.2,4.4),(4.4,3.8),(3.6,3.2),(2.9,2.6)]; SH=E('SH',.36)
for k,(w,d) in enumerate(steps):
    n=max(2,round(w/1.1)); 
    for i in range(n): box(w/n-.012,d,SH,STONE if k<4 else LIGHT,T(-w/2+w/n*(i+.5),DY+d*.5-1.2+k*.36-.0,SH*(k+.5)),.03,'step')
DZ=SH*len(steps)
# ---- chest
CX=T(0,DY+.55,DZ)@Matrix.Scale(E('CS',1.25),4); W,D,H=1.25,.78,.52
WOOD=G('wood'); g=WOOD; p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord'); mp=g.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.2,9,9); g.l(co.outputs['Object'],mp.inputs[0]); n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=3; n.inputs['Detail'].default_value=8; n.inputs['Distortion'].default_value=1.2; g.l(mp.outputs[0],n.inputs['Vector']); g.l(g.ramp(n.outputs[0],[(.3,(.030,.014,.007)),(.7,(.13,.062,.030))]),p.inputs['Base Color']); b=g.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.4; b.inputs['Distance'].default_value=.02; g.l(n.outputs[0],b.inputs['Height']); g.l(b.outputs[0],p.inputs['Normal']); pset(p,Roughness=.45); WOOD=g.m
for k in range(3):
    for yy in(-D/2,D/2): box(W,.05,H/3-.008,WOOD,CX@T(0,yy,H/3*(k+.5)+.05),.01,'plank')
    for xx in(-W/2,W/2): box(.05,D,H/3-.008,WOOD,CX@T(xx,0,H/3*(k+.5)+.05),.01,'plank')
box(W,D,.05,WOOD,CX@T(0,0,.05),.01)
for xx in(-W/2+.02,-W*.22,W*.22,W/2-.02): box(.10,.03,H+.02,IRON,CX@T(xx,-D/2-.03,H/2+.05),.008,'band')
for zz in(.09,H+.03): box(W+.09,.035,.075,IRON,CX@T(0,-D/2-.035,zz),.01,'band')
for xx in(-W/2-.03,W/2+.03):
    box(.035,D+.08,.075,IRON,CX@T(xx,0,H+.03),.01,'band')
box(.24,.05,.26,GOLD,CX@T(0,-D/2-.055,H-.05),.02,'lock'); box(.05,.03,.09,DARK,CX@T(0,-D/2-.085,H-.07),.01,'keyhole')
for xx in(-W/2+.02,-W*.22,W*.22,W/2-.02):
    for zz in(.18,.34,.48): lathe([(.022,0),(.018,.012),(.006,.018)],GOLD,10,CX@T(xx,-D/2-.045,zz)@Rot(90,'X'))
LO=E('LID',72.)  # lid swung back
HG=CX@T(0,D/2,H+.05)@Rot(-LO,'X')
nL=9
for k in range(nL):   # half barrel, seen from inside and in front
    a=math.radians(180*(k+.5)/nL); r=D/2; M=HG@T(0,-D/2-math.cos(a)*r,math.sin(a)*r*.8); box(W,.045,math.pi*r/nL*1.02,WOOD,M@Rot(-math.degrees(a),'X'),.008,'lid')
    for xx in(-W/2+.02,-W*.22,W*.22,W/2-.02): box(.10,.075,math.pi*r/nL*1.04,IRON,M@T(xx,0,0)@Rot(-math.degrees(a),'X'),.006,'lid band')
for xx in(-W/2,W/2):
    V=[(0,-D/2-math.cos(math.radians(180*k/16))*D/2,math.sin(math.radians(180*k/16))*D/2*.8) for k in range(17)]; V=[(x+q,y,z) for q in(-.02,.02) for x,y,z in V]
    me=bpy.data.meshes.new('lid end'); me.from_pydata(V,[],[tuple(range(17)),tuple(reversed(range(17,34)))]+[(k,k+1,18+k,17+k) for k in range(16)]); link(me,'lid end',WOOD,HG@T(xx,0,0))
box(W+.06,.05,.06,IRON,HG@T(0,-D,.0),.01,'lid rim')
# treasure: a mound of coins, a few cups of light between them
coin=bpy.data.meshes.new('coin'); b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=True,segments=20,radius1=.062,radius2=.062,depth=.014); bmesh.ops.bevel(b,geom=[e for e in b.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-6],offset=.004,segments=1,affect='EDGES'); b.to_mesh(coin); b.free(); coin.materials.append(GOLD)
def drop(x,y,z,t=28): link(coin,'coin',None,CX@T(x,y,z)@Rot(R.uniform(0,360),'Z')@Rot(R.gauss(0,t),'X')@Rot(R.gauss(0,t),'Y'))
mound=lambda x,y:H-.02+.20*max(0,1-(x/(W*.52))**2)*max(0,1-(y/(D*.55))**2)
for k in range(620):
    x,y=R.uniform(-W/2+.05,W/2-.05),R.uniform(-D/2+.05,D/2-.05); drop(x,y,mound(x,y)+R.uniform(-.03,.015))
for k in range(150):  # spilled in front, down the top step
    x=R.gauss(0,.42); y=-D/2-.10-abs(R.gauss(0,.22)); z=.01+R.random()*.02
    if y<-D/2-.62: continue
    drop(x,y,z,5)
me=bpy.data.meshes.new('mound'); nn=14; V=[];
for i in range(nn+1):
    for j in range(nn+1): x=-W/2+.03+(W-.06)*i/nn; y=-D/2+.03+(D-.06)*j/nn; V.append((x,y,mound(x,y)-.035))
me.from_pydata(V,[],[(i*(nn+1)+j,(i+1)*(nn+1)+j,(i+1)*(nn+1)+j+1,i*(nn+1)+j+1) for i in range(nn) for j in range(nn)]); link(me,'glow under the coins',emit('hot',(1.,.52,.13),E('HOT',9.)),CX)
# ---- pieces
def piece(name,side,pos,turn,size,mat=None,tag=None):
    INFO.setdefault('shield-bearer',(1.75,0)); INFO.setdefault('assassin',(1.5,0)); INFO['armor']=(1.75,0)
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MODELS}/{name}_{side}.glb'); new=[o for o in bpy.data.objects if o not in before]; o=[q for q in new if q.type=='MESH'][0]
    bpy.context.view_layer.update(); me=o.data.copy(); me.transform(o.matrix_world); a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); a=a.reshape(-1,3); H0,t=INFO.get(name,(1.5,0)); z0,z1=a[:,2].min(),a[:,2].max(); k=H0/(z1-z0); f=a[a[:,2]<z0+(z1-z0)*.06]; c=((f[:,0].min()+f[:,0].max())/2,(f[:,1].min()+f[:,1].max())/2)
    me.transform(Rot(t,'Z')@Matrix.Scale(k,4)@T(-c[0],-c[1],-z0)); 
    for q in new: bpy.data.objects.remove(q)
    if mat: me.materials.clear(); me.materials.append(mat)
    for m in me.materials:
        for nd in m.node_tree.nodes:
            if nd.type=='BSDF_PRINCIPLED': pset(nd,Coat_Weight=.4,Coat_Roughness=.12)
    q=bpy.data.objects.new(tag or name,me); bpy.context.collection.objects.link(q); q.matrix_world=T(*pos)@Rot(turn,'Z')@Matrix.Scale(size,4); return q
HS=E('HS',1.)
wx,wy=E('WAR',(-.12,.1)); ax,ay=E('ARC',(-1.62,.35)); zx,zy=E('WIZ',(1.5,.3))
piece('armor','white',(wx,wy,0),E('WT',178.),1.10*HS,tag='warrior')
def carved(npz,pos,turn,size,mirror=False,tag='archer'):   # our own figure, in the same white marble
    d=np.load(npz); me=bpy.data.meshes.new(tag); me.from_pydata(d['v'].tolist(),[],d['t'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mirror: me.transform(Matrix.Scale(-1,4,(0,1,0))); me.flip_normals()
    g=G('white marble'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord')
    def veins(sc,w,dist,W):
        n=g.n('ShaderNodeTexNoise',noise_dimensions='4D'); n.inputs['W'].default_value=W; n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=7; n.inputs['Distortion'].default_value=dist; g.l(co.outputs['Object'],n.inputs['Vector']); return g.ramp(n.outputs[0],[(.5-w,(0,0,0)),(.5,(1,1,1)),(.5+w,(0,0,0))])
    b=g.n('ShaderNodeTexNoise'); b.inputs['Scale'].default_value=2.2; b.inputs['Detail'].default_value=5; g.l(co.outputs['Object'],b.inputs['Vector']); c=g.ramp(b.outputs[0],[(.3,(.62,.61,.59)),(.7,(.82,.81,.79))])
    m=g.n('ShaderNodeMath',operation='MULTIPLY'); m.inputs[1].default_value=.6; g.l(veins(1.7,.006,1.2,3.),m.inputs[0]); c=g.mix(c,(.10,.09,.085),m.outputs[0])
    ao=g.n('ShaderNodeAmbientOcclusion',samples=4,only_local=True); ao.inputs['Distance'].default_value=.10; c=g.mix(c,g.ramp(ao.outputs['AO'],[(.2,(.16,.15,.15)),(.85,(1,1,1))]),1.,'MULTIPLY'); g.l(c,p.inputs['Base Color']); pset(p,Roughness=.36,Coat_Weight=.4,Coat_Roughness=.12); me.materials.append(g.m)
    o=bpy.data.objects.new(tag,me); bpy.context.collection.objects.link(o); o.matrix_world=T(*pos)@Rot(turn,'Z')@Matrix.Scale(size,4); return o
carved('archer/a.npz',(ax,ay,0),E('AT',42.),E('AS',1.12)*HS,mirror=True)
piece('wizard','white',(zx,zy,0),E('ZT',172.),1.08*HS,tag='wizard')
# the Warrior's shield: a kite shield of steel on the left arm
def shield(M):
    n=28; pts=[]
    for i in range(n+1):
        t=i/n; w=.40*(1-(max(0,t-.30)/.70)**2.1)**.75 if t>.30 else .40-.03*(1-t/.30); pts.append((w,.62-1.25*t))
    top=[(x,.62+.07*(1-(x/.37)**2)) for x in np.linspace(-.37,.37,9)[1:-1]]
    out=[(x,z) for x,z in pts]+[(-x,z) for x,z in reversed(pts[:-1])]+top; bend=lambda x,z:.55*x*x+.06*z*z
    V=[];F=[];m=len(out); rings=[(0.,.0),(.0,.05),(.06,.065),(.09,.05),(.12,.045)]
    cx,cz=0,.05
    for ins,h in rings+[(.55,.05),(.999,.10)]:
        for x,z in out:
            q=1-ins if ins>.2 else 1-ins/.42; X,Z=cx+(x-cx)*q,cz+(z-cz)*q; V.append((X,bend(X,Z)-h,Z))
    k=len(rings)+2
    for r in range(k-1):
        for i in range(m): j=(i+1)%m; F.append((r*m+i,r*m+j,(r+1)*m+j,(r+1)*m+i))
    F.append(tuple(range((k-1)*m,k*m))); F.append(tuple(reversed(range(m)))); me=bpy.data.meshes.new('shield'); me.from_pydata(V,[],F); link(me,'shield',STEEL,M,30)
    LE=rock('leather',(.020,.012,.008),(.060,.035,.020),(.5,.7),.2,5)
    q=[ (cx+(x-cx)*.93,cz+(z-cz)*.95) for x,z in out]   # the back: a raised rim, two straps, rivets
    V=[];F=[]
    for f,h in((1.,.0),(1.,.022),(.86,.022),(.86,-.004)):
        for x,z in q: X,Z=cx+(x-cx)*f,cz+(z-cz)*f; V.append((X,bend(X,Z)+h,Z))
    for r in range(3):
        for i in range(m): j=(i+1)%m; F.append((r*m+i,r*m+j,(r+1)*m+j,(r+1)*m+i))
    me=bpy.data.meshes.new('shield rim'); me.from_pydata(V,[],F); link(me,'shield',GOLD,M,30)
    for zz,ww in((.24,.27),(-.12,.24)):
        box(ww*2,.018,.075,LE,M@T(0,.055,zz)@Rot(6,'Y'),.006,'shield'); 
        for sx in(-1,1): lathe([(.022,0),(.018,.014),(.006,.02)],GOLD,12,M@T(sx*(ww-.04),.066,zz+(-sx*.02))@Rot(-90,'X'),'shield')
    lathe([(.13,0),(.12,.04),(.07,.09),(.01,.105)],GOLD,28,M@T(0,-.09,.08)@Rot(90,'X'),'boss')
shield(T(wx,wy,0)@Rot(E('WT',178.),'Z')@T(*E('SP',(.50,-.42,1.12)))@Rot(E('SR',28.),'Z')@Matrix.Scale(E('SS',.95),4))
LS=E('LS',2.15); LP=E('LP',(0.,DY+2.3,1.4)); LT=E('LT',0.)
box(1.9*LS*.62,1.9*LS*.62,LP[2],STONE,T(LP[0],LP[1],LP[2]/2),.05,'lich plinth')
g=G('lich stone'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord'); n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.1; n.inputs['Detail'].default_value=6; n.inputs['Distortion'].default_value=1.5; g.l(co.outputs['Object'],n.inputs['Vector']); v=g.ramp(n.outputs[0],[(.490,(0,0,0)),(.5,(.45,.45,.45)),(.510,(0,0,0))]); ao=g.n('ShaderNodeAmbientOcclusion',samples=4,only_local=True); ao.inputs['Distance'].default_value=.25; af=g.ramp(ao.outputs['AO'],[(.25,(.05,.05,.06)),(.8,(1,1,1))]); LK=E('LK',.11)
g.l(g.mix(g.mix((LK,LK*1.03,LK*1.1),(.32,.34,.36),v),af,1.,'MULTIPLY'),p.inputs['Base Color']); pset(p,Roughness=.32,Coat_Weight=.4,Coat_Roughness=.1)
lich=piece('lich','black',LP,LT,LS,g.m,tag='lich')
EYE=E('EYE',(.165,-.30,1.02)); ez=emit('eyes',(.10,.46,1.),E('EK',14.))
for sx in(-1,1):
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=3,radius=E('ER',.030)); me=bpy.data.meshes.new('eye'); b.to_mesh(me); b.free(); link(me,'eye',ez,lich.matrix_world@T(sx*EYE[0],EYE[1],EYE[2]),60)
if E('GUARD',1):
    gm=g.m
    for sx in(-1,1):
        gx,gy=E('GP',(2.55,8.3)); q=piece('necromancer','black',(sx*gx,gy,0),-sx*E('GT',14.),E('GS',1.75),gm,tag='guard'); GE=E('GE',(.13,-.30,.86))
        for sy in(-1,1): 
            b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=.018); me=bpy.data.meshes.new('eye'); b.to_mesh(me); b.free(); link(me,'guard eye',emit('guard eyes',(.10,.46,1.),E('GK',4.)),q.matrix_world@T(sy*GE[0],GE[1],GE[2]),60)
# ---- the Wizard's light: a floating frosted prism
PX=E('PX',(2.22,.75,1.72)); 
g=G('prism'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord'); sp=g.n('ShaderNodeSeparateXYZ'); g.l(co.outputs['Generated'],sp.inputs[0]); no=g.n('ShaderNodeNewGeometry')
ad=g.n('ShaderNodeVectorMath',operation='DOT_PRODUCT'); ad.inputs[1].default_value=(.45,.2,.55); g.l(no.outputs['True Normal'],ad.inputs[0]); mr=g.n('ShaderNodeMapRange'); mr.inputs[1].default_value=-.7; mr.inputs[2].default_value=.7; g.l(ad.outputs['Value'],mr.inputs[0]); ma=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(mr.outputs[0],ma.inputs[0]); ma.inputs[1].default_value=.6; mz=g.n('ShaderNodeMath',operation='MULTIPLY'); mz.inputs[1].default_value=.4; g.l(sp.outputs[2],mz.inputs[0]); g.l(mz.outputs[0],ma.inputs[2])
cc=g.ramp(ma.outputs[0],[(0,(.95,.45,.62)),(.25,(.98,.72,.42)),(.5,(.50,.92,.74)),(.75,(.45,.66,1.)),(1,(.80,.52,.98))]); g.l(cc,p.inputs['Base Color']); g.l(cc,p.inputs['Emission Color']); pset(p,Emission_Strength=E('PK',.9),Roughness=.2,Coat_Weight=.6,Transmission_Weight=0.); PR=g.m
hgt,rad=.34,.155; V=[(0,0,hgt),(0,0,-hgt)]+[(rad*math.cos(math.radians(60*k+15)),rad*math.sin(math.radians(60*k+15)),z) for z in(.10,-.10) for k in range(6)]
F=[(0,2+k,2+(k+1)%6) for k in range(6)]+[(2+k,8+k,8+(k+1)%6,2+(k+1)%6) for k in range(6)]+[(1,8+(k+1)%6,8+k) for k in range(6)]
me=bpy.data.meshes.new('prism'); me.from_pydata(V,[],F); link(me,'prism',PR,T(*PX)@Rot(12,'Y')@Matrix.Scale(E('PS',1.),4)).visible_shadow=False
# ---- light
def point(pos,k,col,r=.1,name='pt'):
    l=bpy.data.lights.new(name,'POINT'); l.energy=k; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new(name,l); bpy.context.collection.objects.link(o); o.location=pos; o.visible_camera=False; return o
def spot(pos,look,k,col,ang,blend=1.,r=.05):
    l=bpy.data.lights.new('spot','SPOT'); l.energy=k; l.color=col; l.spot_size=math.radians(ang); l.spot_blend=blend; l.shadow_soft_size=r; o=bpy.data.objects.new('spot',l); bpy.context.collection.objects.link(o); o.location=pos; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(look)-Vector(pos)).to_track_quat('-Z','Y'); o.visible_camera=False; return o
ch=(CX@Vector((0,-.12,H+.34))); 
point(ch,E('KC',900.),(1.,.60,.22),.14,'chest')
point(E('FP',(0.,DY-2.2,2.0)),E('KF',500.),(1.,.62,.26),.25,'chest front').data.volume_factor=.12
if E('FAN',1.)>0:   # hazy prism fan rising from the chest
    for k,(a,c) in enumerate(((-44,(1.,.42,.36)),(-24,(1.,.72,.30)),(0,(.42,1.,.66)),(24,(.36,.58,1.)),(44,(.86,.42,1.)))):
        q=math.radians(a); spot(CX@Vector((0,0,H+.1)),(math.sin(q)*4,DY+.9,DZ+1+math.cos(q)*4),E('FAN',1.)*900,c,34)
point(Vector(PX)+Vector((0,-.05,0)),E('KW',120.),(.66,.80,1.),.16,'wizard light')
area((0,-9.5,4.2),(0,2,1),3.2,E('KD',60.),(.36,.56,1.),sy=4.5)   # what comes in through the door behind us
HERO=bpy.data.collections.new('heroes and floor')
for sx in(-1,1):   # gold edges on the heroes
    k=area((sx*1.7,4.6,3.6),(sx*.3,0,1.2),.7,E('KR',150.),(1.,.60,.24)); k.light_linking.receiver_collection=HERO
for o in bpy.data.objects:
    if o.name.split('.')[0] in('warrior','archer','wizard','shield','boss','tile'): HERO.objects.link(o)
world(E('WS',.02),(.02,.03,.05),(.03,.04,.06))
# ---- haze
hz=E('HZ',.028)
if hz>0:
    g=G('haze'); vs=g.n('ShaderNodeVolumePrincipled'); g.l(vs.outputs[0],g.out.inputs['Volume']); vs.inputs['Density'].default_value=hz; vs.inputs['Anisotropy'].default_value=E('AN',.25); vs.inputs['Color'].default_value=(.92,.94,1,1)
    if E('PATCH',1):
        ge=g.n('ShaderNodeNewGeometry'); mp=g.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.45,.35,.8); g.l(ge.outputs['Position'],mp.inputs[0]); n=g.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.; n.inputs['Detail'].default_value=3; g.l(mp.outputs[0],n.inputs['Vector']); r=g.n('ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.70; r.inputs[3].default_value=hz*.45; r.inputs[4].default_value=hz*1.9; g.l(n.outputs[0],r.inputs[0]); g.l(r.outputs[0],vs.inputs['Density'])
    me=bpy.data.meshes.new('air'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); b.to_mesh(me); b.free(); link(me,'air',g.m,T(0,2.4,4.5)@Matrix.Diagonal((10.4,24.0,8.9,1)))
C.volume_bounces=0; C.max_bounces=5; C.diffuse_bounces=2; C.glossy_bounces=3; C.transmission_bounces=2; C.volume_step_rate=4 if hasattr(C,'volume_step_rate') else 1
cam=E('CAM',(0.,-6.2,2.15)); look=E('LOOK',(0.,6.,2.55))
camera(cam,look,lens=E('LENS',34.),fstop=E('FS',0.) or None,focus=(0,1,1.6),shift=E('SHIFT',(0.,0.)))
if __name__=='__main__':
    a=sys.argv
    if 'BD' in os.environ:
        q=E('BD',(0.,0.,1.,1.)); r=s.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_min_y,r.border_max_x,r.border_max_y=q
    render(a[1],E('RW',1200),E('RH',630),int(a[3]),int(a[2]),E('EXP',0.))
