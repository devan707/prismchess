# Shared parts for the Prism Chess board-shape pictures: piece loading, crystal and marble, light, camera, render.
import bpy, math, os, sys
from mathutils import Vector, Matrix, Quaternion
MODELS=os.environ.get('MODELS','/mnt/project-files/prism-chess-cinematics/models')
NEW=os.environ.get('NEWP','/mnt/project-files/prism-chess-3d-clearer/new-pieces')
# name: (height, turn in degrees so the piece faces -Y). Heights are for a cell about 1 wide.
INFO={'pawn':(1.05,0),'rook':(1.25,0),'knight':(1.45,90),'bishop':(1.55,0),'queen':(1.72,0),'king':(1.9,0),
 'dragon':(1.95,0),'crystal-dragon':(1.75,90),'octopus':(1.5,0),'jellyfish':(1.6,0),'cobra':(1.65,0),'eagle':(1.55,0),'elephant':(1.5,0),
 'wizard':(1.75,0),'lich':(1.75,0),'juggernaut':(1.45,0),'archer':(1.5,-90),'shark':(1.6,0),'lion':(1.55,0),'necromancer':(1.5,0),
 'wolf':(1.55,0),'owl':(1.45,0),'stag':(1.7,0),'portal':(1.5,0),'tower':(1.55,0),'armor':(1.6,0),'peacock':(1.6,0)}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles
    c.device='CPU'; c.use_adaptive_sampling=True; c.adaptive_threshold=.02
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=10; c.transmission_bounces=8; c.glossy_bounces=4; c.diffuse_bounces=3; c.transparent_max_bounces=8
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    return s
class G:
    """tiny helper for shader nodes"""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,k,**kw):
        x=s.t.nodes.new(k)
        for a,b in kw.items(): setattr(x,a,b)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def ramp(s,fac,stops,interp='LINEAR'):
        r=s.n('ShaderNodeValToRGB'); r.color_ramp.interpolation=interp
        e=r.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1) if len(c)==3 else c
        s.l(fac,r.inputs[0]); return r.outputs[0]
    def mix(s,a,b,f,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for v,i in ((f,0),(a,6),(b,7)):
            if hasattr(v,'default_value') or hasattr(v,'is_output'): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v,1)
        return x.outputs[2]
def pset(p,**kw):
    for k,v in kw.items(): p.inputs[k.replace('_',' ')].default_value=v
PASTEL=[(0,(.80,.70,.86)),(.25,(.70,.78,.92)),(.5,(.70,.90,.86)),(.72,(.92,.88,.74)),(1,(.92,.74,.80))]
def crystal(seed=0.,smoke=1.):
    """frosted crystal: smoky foot, bright clear head, dark creases, a haze of pastel"""
    g=G('crystal%s'%seed); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0])
    at=g.n('ShaderNodeAttribute',attribute_name='up'); up=at.outputs['Fac']
    body=g.ramp(up,[(0,(.07,.09,.12)),(.10,(.13,.16,.20)),(.40,(.62,.68,.74)),(.66,(.93,.95,.97))])
    co=g.n('ShaderNodeTexCoord'); no=g.n('ShaderNodeTexNoise',noise_dimensions='4D'); no.inputs['Scale'].default_value=1.1; no.inputs['Detail'].default_value=1; no.inputs['W'].default_value=seed*7.3
    g.l(co.outputs['Object'],no.inputs['Vector'])
    mr=g.n('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; g.l(no.outputs[0],mr.inputs[0])
    tint=g.ramp(mr.outputs[0],PASTEL); c=g.mix(body,tint,.75,'MULTIPLY')
    ao=g.n('ShaderNodeAmbientOcclusion',samples=4,only_local=True); ao.inputs['Distance'].default_value=.14
    aof=g.ramp(ao.outputs['AO'],[(.25,(.10,.13,.19)),(.78,(1,1,1))]); c=g.mix(c,aof,1.,'MULTIPLY')
    g.l(c,p.inputs['Base Color']); g.l(c,p.inputs['Emission Color'])
    pset(p,Emission_Strength=.20,Roughness=.17,IOR=1.5,Transmission_Weight=.5,Coat_Weight=.5,Coat_Roughness=.04,Thin_Film_Thickness=430.,Thin_Film_IOR=1.33)
    # glancing edges go dark and clear, like thick glass, so the outline can be read on any cell
    return g.m
def marble(tex,seed=0.):
    """dark marble from the model's own picture, lifted a little so it stands off the board"""
    g=G('marble%s'%seed); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0])
    if tex:
        im=g.n('ShaderNodeTexImage',image=tex); src=im.outputs[0]
        bw=g.n('ShaderNodeRGBToBW'); g.l(src,bw.inputs[0])
        c=g.ramp(bw.outputs[0],[(0,(.016,.018,.023)),(.06,(.034,.038,.047)),(.30,(.26,.31,.34)),(1,(.5,.56,.6))])
    else: c=None
    co=g.n('ShaderNodeTexCoord'); b=g.n('ShaderNodeTexNoise',noise_dimensions='4D'); b.inputs['W'].default_value=seed*3.1; b.inputs['Scale'].default_value=1.0; b.inputs['Detail'].default_value=5; b.inputs['Distortion'].default_value=1.5; g.l(co.outputs['Object'],b.inputs['Vector'])
    v=g.ramp(b.outputs[0],[(.490,(0,0,0)),(.5,(.8,.8,.8)),(.510,(0,0,0))]); c=g.mix(c if c is not None else (.02,.022,.028),(.13,.155,.17),v)
    g.l(c,p.inputs['Base Color'])
    pset(p,Roughness=.34,Coat_Weight=.35,Coat_Roughness=.12,Specular_IOR_Level=.5)
    return g.m
_cache={}
def _files(name,side):
    if name in('king','bishop'): return f'{NEW}/set2/{name}.glb'
    if name=='queen': return f'{NEW}/set1/{name}.glb'
    return f'{MODELS}/{name}_{side}.glb'
def mesh(name,side):
    k=(name,side)
    if k in _cache: return _cache[k]
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=_files(name,side))
    new=[o for o in bpy.data.objects if o not in before]; ms=[o for o in new if o.type=='MESH']
    import numpy as np
    bpy.context.view_layer.update()
    for o in ms:
        o.data=o.data.copy(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix()
    if len(ms)>1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in ms: o.select_set(True)
        bpy.context.view_layer.objects.active=ms[0]; bpy.ops.object.join()
    o=ms[0]; me=o.data; n=len(me.vertices); a=np.empty(n*3,'f'); me.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    H,turn=INFO.get(name,(1.5,0))
    z0,z1=a[:,2].min(),a[:,2].max(); a[:,2]-=z0; s=H/(z1-z0)
    foot=a[a[:,2]<(z1-z0)*.06]; cx=(foot[:,0].min()+foot[:,0].max())/2; cy=(foot[:,1].min()+foot[:,1].max())/2
    a[:,0]-=cx; a[:,1]-=cy; a*=s
    t=math.radians(turn); x,y=a[:,0].copy(),a[:,1].copy(); a[:,0]=x*math.cos(t)-y*math.sin(t); a[:,1]=x*math.sin(t)+y*math.cos(t)
    me.vertices.foreach_set('co',a.ravel())
    at=me.attributes.new('up','FLOAT','POINT'); at.data.foreach_set('value',(a[:,2]/H).astype('f'))
    me.update()
    tex=None
    if side=='black':
        if name in('king','bishop','queen'):
            tex=bpy.data.images.load(_files(name,side).replace('.glb','_dark.jpg'))
        else:
            for m in me.materials:
                if m and m.use_nodes:
                    for nd in m.node_tree.nodes:
                        if nd.type=='TEX_IMAGE' and nd.image and (tex is None or any(l.to_socket.name=='Base Color' for l in nd.outputs[0].links)): tex=nd.image
    me.materials.clear()
    me.materials.append(crystal(len(_cache)*.37) if side=='white' else marble(tex,len(_cache)))
    me.polygons.foreach_set('material_index',[0]*len(me.polygons))
    r=float(np.sqrt((foot[:,0]-cx)**2+(foot[:,1]-cy)**2).max()*s)
    for q in new:
        try: bpy.data.objects.remove(q)
        except ReferenceError: pass
    _cache[k]=(me,r,float(np.abs(a[:,:2]).max())); print(name,side,'foot',round(r,2),'reach',round(_cache[k][2],2),n); return _cache[k]
def put(name,side,pos,face=(0,-1,0),up=(0,0,1),size=1.,foot=None):
    """stand a piece at pos, its foot flat against up, looking along face. foot: widest allowed foot radius"""
    me,r,_=mesh(name,side); o=bpy.data.objects.new(f'{side} {name}',me); bpy.context.collection.objects.link(o)
    u=Vector(up).normalized(); f=Vector(face); f=(f-u*f.dot(u)).normalized(); x=u.cross(f)*-1
    # local -Y is the front
    y=-f; x=y.cross(u); R=Matrix((x,y,u)).transposed().to_4x4()
    s=size if foot is None else min(size,foot/r)
    o.matrix_world=Matrix.Translation(Vector(pos))@R@Matrix.Scale(s,4); return o
def camera(pos,look,lens=50,fstop=None,focus=None,shift=(0,0),roll=0):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); bpy.context.collection.objects.link(o)
    d=Vector(look)-Vector(pos); q=d.to_track_quat('-Z','Y'); o.location=pos; o.rotation_mode='QUATERNION'; o.rotation_quaternion=q@Quaternion((0,0,1),math.radians(roll))
    c.lens=lens; c.sensor_width=36; c.shift_x,c.shift_y=shift
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or look)-Vector(pos)).length
    bpy.context.scene.camera=o; return o
def area(pos,look,size,power,color=(1,1,1),sy=None,cam=False):
    l=bpy.data.lights.new('area','AREA'); l.energy=power; l.color=color; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('area',l); bpy.context.collection.objects.link(o); o.location=pos
    o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(look)-Vector(pos)).to_track_quat('-Z','Y'); o.visible_camera=cam; return o
def world(strength=.25,low=(.010,.013,.018),high=(.05,.06,.075)):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree
    bg=t.nodes['Background'] if 'Background' in t.nodes else t.nodes.new('ShaderNodeBackground')
    co=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); r=t.nodes.new('ShaderNodeValToRGB')
    t.links.new(co.outputs['Generated'],sp.inputs[0]); t.links.new(sp.outputs[2],r.inputs[0])
    r.color_ramp.elements[0].color=(*low,1); r.color_ramp.elements[1].color=(*high,1)
    t.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength
    if not any(n.type=='OUTPUT_WORLD' for n in t.nodes): t.nodes.new('ShaderNodeOutputWorld')
    t.links.new(bg.outputs[0],next(n for n in t.nodes if n.type=='OUTPUT_WORLD').inputs[0])
def render(path,w,h,spp=32,pct=100,exposure=0):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=pct
    s.cycles.samples=spp; s.view_settings.exposure=exposure; s.render.filepath=path; s.render.image_settings.file_format='PNG'
    import time; t=time.time(); bpy.ops.render.render(write_still=True); print('rendered',path,round(time.time()-t,1),'s')
