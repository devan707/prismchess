# Dark Prism map, shared parts. One unit is one chess square of the country; the country is 8 squares wide.
# Everything is seen by the same flat (orthographic) camera, so pictures made on their own fit together anywhere.
import sys, os, math, random
sys.path.insert(0,'/mnt/project-files/prism-chess-1.3/board-shapes/source')
from lib import *
import numpy as np, bmesh
EL=math.radians(42); SX=1.; SY=math.sin(EL); SZ=math.cos(EL)      # one step right, away and up, in picture units
T=lambda x,y,z:Matrix.Translation((x,y,z)); Rot=lambda a,ax:Matrix.Rotation(math.radians(a),4,ax)
def ortho(cx,cv,w,h,px):
    """look at the picture-plane window centred on (cx,cv), w by h units, px pixels a unit"""
    s=bpy.context.scene; c=bpy.data.cameras.new('cam'); c.type='ORTHO'; o=bpy.data.objects.new('cam',c); s.collection.objects.link(o)
    d=Vector((0,math.cos(EL),-math.sin(EL))); up=Vector((0,math.sin(EL),math.cos(EL)))
    o.location=Vector((cx,0,0))+up*cv-d*60; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('-Z','Y'); c.clip_end=200
    s.render.resolution_x=round(w*px); s.render.resolution_y=round(h*px); s.render.resolution_percentage=100; c.ortho_scale=max(w,h); s.camera=o; return o
def link(me,name,mat=None,M=Matrix(),smooth=None):
    if mat: me.materials.clear(); me.materials.append(mat)
    if smooth is not None: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); o.matrix_world=M; return o
_box={}
def box(sx,sy,sz,mat,M=Matrix(),bev=.02,name='box'):
    k=(round(sx,3),round(sy,3),round(sz,3),bev,mat.name)
    if k not in _box:
        me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(sx,sy,sz),verts=b.verts)
        if bev: bmesh.ops.bevel(b,geom=b.edges[:],offset=bev,segments=2,affect='EDGES',profile=.6)
        b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(40)); me.materials.append(mat); _box[k]=me
    return link(_box[k],name,None,M)
def lathe(prof,mat,n=40,M=Matrix(),name='turned',smooth=35):
    V=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in prof for i in range(n)]
    F=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]+[tuple(range((len(prof)-1)*n,len(prof)*n)),tuple(reversed(range(n)))]
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); return link(me,name,mat,M,smooth)
def stone(name,a,b,rough=(.45,.8),bump=.4,scale=5.,snow=0.):
    g=G(name); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); ge=g.n('ShaderNodeNewGeometry')
    n1=g.n('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=scale*.5; n1.inputs['Detail'].default_value=7; g.l(ge.outputs['Position'],n1.inputs['Vector'])
    oi=g.n('ShaderNodeObjectInfo'); c=g.ramp(n1.outputs[0],[(.3,a),(.72,b)]); v=g.ramp(oi.outputs['Random'],[(0,(.55,.55,.58)),(1,(1.,1.,1.))]); c=g.mix(c,v,1.,'MULTIPLY')
    n2=g.n('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=scale*3; n2.inputs['Detail'].default_value=8; n2.inputs['Roughness'].default_value=.7; g.l(ge.outputs['Position'],n2.inputs['Vector'])
    g.l(c,p.inputs['Base Color']); bu=g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump; bu.inputs['Distance'].default_value=.03; g.l(n2.outputs[0],bu.inputs['Height']); g.l(bu.outputs[0],p.inputs['Normal'])
    g.l(g.ramp(n1.outputs[0],[(.35,(rough[0],)*3),(.65,(rough[1],)*3)]),p.inputs['Roughness']); return g.m
def emit(name,col,k):
    g=G(name); e=g.n('ShaderNodeEmission'); g.l(e.outputs[0],g.out.inputs[0]); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=k; return g.m
def point(pos,k,col,r=.08):
    l=bpy.data.lights.new('pt','POINT'); l.energy=k; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new('pt',l); bpy.context.collection.objects.link(o); o.location=pos; o.visible_camera=False; return o
def moon(k=2.6,fill=.35):
    """the same moon over every picture: from the upper left, a little behind, so tops and left edges catch it"""
    l=bpy.data.lights.new('moon','SUN'); l.energy=k; l.color=(.66,.78,1.); l.angle=math.radians(3); o=bpy.data.objects.new('moon',l); bpy.context.collection.objects.link(o)
    d=Vector((.62,-.42,-.72)); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('-Z','Y')
    l=bpy.data.lights.new('fill','SUN'); l.energy=fill; l.color=(.80,.62,1.); l.angle=math.radians(40); o=bpy.data.objects.new('fill',l); bpy.context.collection.objects.link(o)
    o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector((-.5,.6,-.6)).to_track_quat('-Z','Y')
    world(.5,(.018,.022,.034),(.035,.045,.075))
def out(path,spp=48,alpha=False,exp=0.):
    s=bpy.context.scene; s.cycles.samples=spp; s.render.film_transparent=alpha; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA' if alpha else 'RGB'; s.view_settings.exposure=exp
    s.render.filepath=os.path.abspath(path); s.cycles.max_bounces=5; s.cycles.diffuse_bounces=2; s.cycles.glossy_bounces=2; s.cycles.transmission_bounces=4; bpy.ops.render.render(write_still=True); print('done',path)
