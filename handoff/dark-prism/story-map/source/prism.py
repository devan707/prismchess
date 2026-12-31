# The prism over the realm: python3 prism.py dark|lit out.png pixels samples
from base import *
which,PATH,PX,SPP=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); s=reset()
def gem(M,h,r,mat):
    n=6; V=[(0,0,h),(0,0,-h)]+[(r*math.cos(math.radians(60*k+15)),r*math.sin(math.radians(60*k+15)),z) for z in(h*.34,-h*.30) for k in range(n)]
    F=[(0,2+k,2+(k+1)%n) for k in range(n)]+[(2+k,8+k,8+(k+1)%n,2+(k+1)%n) for k in range(n)]+[(1,8+(k+1)%n,8+k) for k in range(n)]
    b=bmesh.new(); me=bpy.data.meshes.new('gem'); me.from_pydata(V,[],F); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); bmesh.ops.bevel(b,geom=b.edges[:],offset=.018,segments=2,affect='EDGES'); b.to_mesh(me); b.free(); return link(me,'gem',mat,M)
g=G('prism'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); co=g.n('ShaderNodeTexCoord'); sp=g.n('ShaderNodeSeparateXYZ'); g.l(co.outputs['Generated'],sp.inputs[0]); no=g.n('ShaderNodeNewGeometry')
ad=g.n('ShaderNodeVectorMath',operation='DOT_PRODUCT'); ad.inputs[1].default_value=(.62,-.1,.35); g.l(no.outputs['True Normal'],ad.inputs[0]); mr=g.n('ShaderNodeMapRange'); mr.inputs[1].default_value=-.7; mr.inputs[2].default_value=.7; g.l(ad.outputs['Value'],mr.inputs[0]); ma=g.n('ShaderNodeMath',operation='MULTIPLY_ADD'); g.l(mr.outputs[0],ma.inputs[0]); ma.inputs[1].default_value=.62; mz=g.n('ShaderNodeMath',operation='MULTIPLY'); mz.inputs[1].default_value=.38; g.l(sp.outputs[2],mz.inputs[0]); g.l(mz.outputs[0],ma.inputs[2])
nz=g.n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=6; nz.inputs['Distortion'].default_value=1.4; g.l(co.outputs['Object'],nz.inputs['Vector'])
if which=='lit':
    c=g.ramp(ma.outputs[0],[(0,(.90,.26,.36)),(.25,(.92,.55,.22)),(.5,(.26,.78,.52)),(.75,(.22,.46,.95)),(1,(.60,.28,.90))]); fr=g.ramp(nz.outputs[0],[(.35,(.72,.72,.74)),(.65,(1,1,1))]); c=g.mix(c,fr,1.,'MULTIPLY'); g.l(c,p.inputs['Base Color']); g.l(c,p.inputs['Emission Color']); pset(p,Emission_Strength=.34,Roughness=.22,Coat_Weight=.4)
else:
    c=g.ramp(nz.outputs[0],[(.35,(.020,.022,.032)),(.5,(.045,.048,.065)),(.52,(.16,.15,.20)),(.54,(.045,.048,.065))]); g.l(c,p.inputs['Base Color']); pset(p,Roughness=.14,Coat_Weight=1.,Coat_Roughness=.04,Specular_IOR_Level=.8)
gem(Rot(9,'Y')@Rot(8,'Z'),1.,.46,g.m)
area((-3.6,-3,1.6) if which=='lit' else (-3.8,.4,1.2),(0,0,0),2.,70 if which=='lit' else 150,(.70,.80,1.)); area((3.2,-1,.5),(0,0,0),1.4,150,(.75,.55,1.)); area((0,-3,-3),(0,0,0),1.5,40,(.5,.9,.85)); world(.6,(.02,.025,.04),(.06,.07,.10))
ortho(0,0,1.5,2.,PX); out(PATH,SPP,True,.2)
