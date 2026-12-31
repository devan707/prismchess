# Cells, frames and the room, shared by the four boards.
from lib import *
import numpy as np, random
def stone(name,dark,light,vein,rough=.2,veins=.5):
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0])
    geo=g.n('ShaderNodeNewGeometry'); oi=g.n('ShaderNodeObjectInfo'); 
    ad=g.n('ShaderNodeVectorMath',operation='MULTIPLY_ADD'); ad.inputs[1].default_value=(1,1,1)
    cm=g.n('ShaderNodeCombineXYZ'); mu=g.n('ShaderNodeMath',operation='MULTIPLY'); mu.inputs[1].default_value=40; g.l(oi.outputs['Random'],mu.inputs[0])
    g.l(mu.outputs[0],cm.inputs[0]); g.l(mu.outputs[0],cm.inputs[2]); g.l(geo.outputs['Position'],ad.inputs[0]); g.l(cm.outputs[0],ad.inputs[2])
    a=g.n('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=1.4; a.inputs['Detail'].default_value=6; a.inputs['Distortion'].default_value=.6; g.l(ad.outputs[0],a.inputs['Vector'])
    c=g.ramp(a.outputs[0],[(.3,dark),(.7,light)])
    b=g.n('ShaderNodeTexNoise'); b.inputs['Scale'].default_value=1.0; b.inputs['Detail'].default_value=5; b.inputs['Distortion'].default_value=1.6; g.l(ad.outputs[0],b.inputs['Vector'])
    v=g.ramp(b.outputs[0],[(.485,(0,0,0)),(.5,(1,1,1)),(.515,(0,0,0))]); m=g.n('ShaderNodeMath',operation='MULTIPLY'); m.inputs[1].default_value=veins; g.l(v,m.inputs[0])
    c=g.mix(c,vein,m.outputs[0]); g.l(c,p.inputs['Base Color'])
    pset(p,Roughness=rough,Coat_Weight=0 if rough>.5 else .35,Coat_Roughness=.08); return g.m
def metal(name,col,rough=.3):
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); p.inputs['Base Color'].default_value=(*col,1); pset(p,Metallic=1.,Roughness=rough); return g.m
def glow(name,col,power=.5):
    """a frosted glass cell softly lit from below, brightest in its middle: marks where a piece can go"""
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); p.inputs['Base Color'].default_value=(*[c*.35 for c in col],1); p.inputs['Emission Color'].default_value=(*col,1)
    pset(p,Emission_Strength=power,Roughness=.32,Coat_Weight=.5); return g.m
def haze(i,n):
    """icy green to lavender along a path: a hint of the prism, never a full rainbow"""
    a,b,c=(.30,.68,.58),(.30,.48,.85),(.62,.38,.80); t=2*i/max(1,n-1); u,v=(a,b) if t<1 else (b,c); t%=1.0000001; t=t if t<=1 else t-1
    return tuple(x+(y-x)*t for x,y in zip(u,v))
def build(name,V,F,mat,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); me.validate(); 
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.materials.append(mat); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if smooth:
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(50))
    return o
PROFILE=((0,-1),(0,-.045),(.012,-.014),(.04,0))  # inset, height: a softly rounded edge
def poly(ring,mat,t=.16,gap=.012,name='cell'):
    """ring(inset,h) gives the outline. Flat cells."""
    V=[];F=[];n=None
    for m,h in PROFILE:
        r=ring(gap+m,-t if h==-1 else h); n=len(r); V+=r
    for k in range(len(PROFILE)-1):
        for i in range(n): j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    b=(len(PROFILE)-1)*n; F.append(tuple(range(b,b+n))); F.append(tuple(reversed(range(n))))
    return build(name,V,F,mat)
def patch(P,mat,nu=10,nv=10,name='cell',t=.16,gap=.012,su=1.,sv=1.):
    """curved cell. P(u,v,h), u and v in 0..1; su, sv: its size, so the edge is the same width all round"""
    e=[gap+m for m,_ in PROFILE[1:]]; hs=[h for _,h in PROFILE[1:]]
    def axis(n,s): 
        a=[x/s for x in e]; mid=np.linspace(a[-1],1-a[-1],n)[1:-1].tolist(); return a+mid+[1-x for x in reversed(a)]
    U,W_=axis(nu,su),axis(nv,sv)
    def hh(i,n): k=min(i,n-1-i); return hs[k] if k<3 else 0
    V=[P(u,v,min(hh(i,len(U)),hh(j,len(W_)))) for i,u in enumerate(U) for j,v in enumerate(W_)]; m=len(W_)
    F=[(i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1) for i in range(len(U)-1) for j in range(m-1)]
    edge=[i*m for i in range(len(U))]+[(len(U)-1)*m+j for j in range(1,m)]+[i*m+m-1 for i in range(len(U)-2,-1,-1)]+[j for j in range(m-2,0,-1)]
    uv=[(U[k//m],W_[k%m]) for k in edge]; b=len(V); V+=[P(u,v,-t) for u,v in uv]; n=len(edge)
    for i in range(n): j=(i+1)%n; F.append((edge[i],edge[j],b+j,b+i))
    return build(name,V,F,mat)
def prism(ring,z0,z1,mat,bev=.03,name='frame'):
    V=ring(0,z0+bev)+ring(0,z1-bev)+ring(bev*.3,z1-bev*.3)+ring(bev,z1); n=len(V)//4; F=[]
    V=ring(bev,z0)+V; 
    for k in range(4):
        for i in range(n): j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    F.append(tuple(range(4*n,5*n))); F.append(tuple(reversed(range(n)))); return build(name,V,F,mat)
def lathe(prof,mat,n=160,name='turned',at=(0,0,0)):
    V=[(at[0]+r*math.cos(2*math.pi*i/n),at[1]+r*math.sin(2*math.pi*i/n),at[2]+z) for r,z in prof for i in range(n)]
    F=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]; return build(name,V,F,mat)
def colors():
    return dict(dark=stone('dark',(.010,.050,.040),(.022,.092,.072),(.20,.34,.29)),
      light=stone('light',(.31,.35,.34),(.47,.52,.50),(.16,.21,.20),veins=.35),
      mid=stone('mid',(.060,.072,.098),(.105,.122,.155),(.30,.34,.40)),
      frame=stone('frame',(.012,.013,.016),(.030,.032,.038),(.12,.13,.15),rough=.25,veins=.25),
      line=metal('line',(.55,.47,.36),.32), table=stone('table',(.006,.0065,.008),(.014,.015,.019),(.040,.043,.052),rough=.58,veins=.25))
def g_z(g,co):
    ge=g.n('ShaderNodeNewGeometry'); q=g.n('ShaderNodeSeparateXYZ'); g.l(ge.outputs['Position'],q.inputs[0]); m=g.n('ShaderNodeMapRange'); m.inputs[1].default_value=-.6; m.inputs[2].default_value=3.5; g.l(q.outputs[2],m.inputs[0]); return m.outputs[0]
def fade_table(m,center,r0,r1):
    t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); src=p.inputs['Base Color'].links[0].from_socket
    ge=t.nodes.new('ShaderNodeNewGeometry'); d=t.nodes.new('ShaderNodeVectorMath'); d.operation='DISTANCE'; d.inputs[1].default_value=center; t.links.new(ge.outputs['Position'],d.inputs[0])
    r=t.nodes.new('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.inputs[4].default_value=.86; r.inputs[1].default_value=r0; r.inputs[2].default_value=r1; t.links.new(d.outputs['Value'],r.inputs[0])
    o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); mx=t.nodes.new('ShaderNodeMixShader'); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(.0125,.0125,.019,1); e.inputs[1].default_value=1
    t.links.new(r.outputs[0],mx.inputs[0]); t.links.new(p.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0])
def room(M,z=0.,r=60,back=26,center=(0,0),haze_power=1.,dirn=(0,1),spread=1.,hz=6.):
    """dark stone table and a far wall with a soft pastel haze on it"""
    fade_table(M['table'],(center[0],center[1],z),7,back*1.0); lathe([(0.001,z),(r,z)],M['table'],96,'table')
    g=G('wall'); em=g.n('ShaderNodeEmission'); g.l(em.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord')
    mp=g.n('ShaderNodeMapping'); g.l(co.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=(1/(92*spread),)*3
    ln=g.n('ShaderNodeVectorMath',operation='LENGTH'); g.l(mp.outputs[0],ln.inputs[0]); f=g.ramp(ln.outputs['Value'],[(0,(1,1,1)),(.10,(.62,.62,.62)),(.24,(.13,.13,.13)),(.5,(0,0,0))],'EASE')
    sp=g.n('ShaderNodeSeparateXYZ'); g.l(co.outputs['Generated'],sp.inputs[0])
    no=g.n('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.2; no.inputs['Detail'].default_value=1; g.l(co.outputs['Generated'],no.inputs['Vector'])
    ad=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(no.outputs[0],ad.inputs[0]); ad.inputs[1].default_value=.35; g.l(sp.outputs[0],ad.inputs[2])
    c=g.ramp(ad.outputs[0],[(.38,(.10,.20,.19)),(.55,(.11,.15,.24)),(.72,(.18,.13,.24)),(.90,(.24,.15,.15))],'EASE')
    up=g.ramp(g_z(g,co),[(0,(0,0,0)),(1,(1,1,1))],'EASE'); g.l(g.mix((.0125,.0125,.019),g.mix((.0125,.0125,.019),c,up),f),em.inputs[0]); em.inputs[1].default_value=haze_power
    d=Vector((*dirn,0)).normalized(); w=46*spread; c0=Vector((center[0],center[1],hz))+d*back; x=Vector((d.y,-d.x,0))
    me=bpy.data.meshes.new('wall'); P=[(-w,-w,0),(w,-w,0),(w,w,0),(-w,w,0)]; me.from_pydata(P,[],[(0,1,2,3)]); me.materials.append(g.m)
    o=bpy.data.objects.new('wall',me); bpy.context.collection.objects.link(o); o.matrix_world=Matrix.Translation(c0)@Matrix((x,Vector((0,0,1)),-d)).transposed().to_4x4()
    o.visible_shadow=False; return o
def lights(cx=0,cy=0,az=0,k=1.,span=5.):
    """key from the upper left of the view, cool rim from behind right, soft pastel fills. az: where the camera stands, degrees"""
    a=math.radians(az); R=lambda x,y:(cx+x*math.cos(a)-y*math.sin(a),cy+x*math.sin(a)+y*math.cos(a)); t=(cx,cy,.6); s=span/5
    area((*R(-7*s,-1.*s),8*s),t,2.0*s,2300*k*s*s,(1,.965,.92))
    area((*R(7.5*s,6*s),6.5*s),t,3*s,1500*k*s*s,(.80,.88,1),sy=5*s)
    area((*R(-6*s,8*s),5*s),t,3*s,900*k*s*s,(.95,.84,1),sy=5*s)
    area((*R(3*s,-10*s),4*s),t,6*s,170*k*s*s,(.86,.95,1))
def args():
    a=sys.argv[1:]; return a[0],int(a[1]) if len(a)>1 else 40,int(a[2]) if len(a)>2 else 32
def overlaps():
    """list pieces that touch another piece or anything but their own cell"""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update(); P=[];Q=[]
    for o in bpy.data.objects:
        if o.type!='MESH' or o.name.startswith(('wall','table','dot')): continue
        b=BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons]); (P if o.name.startswith(('white ','black ')) else Q).append((o.name,b,o))
    n=0
    for i,(a,b,o) in enumerate(P):
        for c,d,_ in P[i+1:]:
            if b.overlap(d): print('OVERLAP',a,'|',c); n+=1
        for c,d,_ in Q:
            h=b.overlap(d)
            if h:
                up=[o.data.polygons[x].center.z for x,_ in h]
                if max(up)>.06: print('OVERLAP',a,'|',c,'height',round(max(up),2)); n+=1
    print('checked',len(P),'pieces, overlaps:',n)
def shoot(cam_draft_only=None,W0=1600,H0=2000,exposure=0):
    if os.environ.get('CHECK'): return overlaps()
    p,pct,spp=args(); render(p,W0,H0,spp,pct,exposure)

def dome(P,mat,n=64,gap=.012,t=.16,rings=8,name='pole'):
    """a round curved cell. P(a, m, h): angle, inset from the edge, height"""
    V=[];F=[];prof=[(gap,-t)]+[(gap+m,h) for m,h in PROFILE[1:]]+[(None,k/rings) for k in range(1,rings)]
    for m,h in prof: V+=[P(2*math.pi*i/n,m,h) if m is not None else P(2*math.pi*i/n,-h,0) for i in range(n)]
    for k in range(len(prof)-1):
        for i in range(n): j=(i+1)%n; F.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
    b=(len(prof)-1)*n; F.append(tuple(range(b,b+n))); return build(name,V,F,mat)
RING=[None]
def dots(places,r=.17,power=1.25):
    """small discs of lit frosted glass on the cells a piece can move to, like the dots in the game. places: (point, up)"""
    n=32; RING[0]=metal('ring',(.03,.035,.045),.35)
    for i,(p,u) in enumerate(places):
        p,u=Vector(p),Vector(u).normalized(); x=u.orthogonal().normalized(); y=u.cross(x)
        V=[p+(x*math.cos(2*math.pi*k/n)+y*math.sin(2*math.pi*k/n))*q+u*h for q,h in((r,.004),(r,.022),(r*.93,.034)) for k in range(n)]
        F=[(a*n+k,a*n+(k+1)%n,(a+1)*n+(k+1)%n,(a+1)*n+k) for a in range(2) for k in range(n)]+[tuple(range(2*n,3*n))]
        build('dot',V,F,glow('dot',haze(i,len(places)),power))
        prof=((1.02,.002),(1.02,.026),(1.10,.034),(1.24,.026),(1.27,.002)); V=[p+(x*math.cos(2*math.pi*k/n)+y*math.sin(2*math.pi*k/n))*r*q+u*h for q,h in prof for k in range(n)]
        build('dot ring',V,[(a*n+k,a*n+(k+1)%n,(a+1)*n+(k+1)%n,(a+1)*n+k) for a in range(4) for k in range(n)],RING[0])
def clearglass(tr=.75):
    g=G('glass'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); p.inputs['Base Color'].default_value=(.80,.86,.93,1); p.inputs['Emission Color'].default_value=(.6,.66,.85,1)
    pset(p,Roughness=.12,Transmission_Weight=tr,IOR=1.4,Emission_Strength=.10,Thin_Film_Thickness=430.,Thin_Film_IOR=1.33); return g.m
