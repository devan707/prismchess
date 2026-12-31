# passes for the board picture: normals, positions and soft light, seen straight on. python3 flat.py a.npz turn
import sys; sys.path.insert(0,'/mnt/project-files/prism-chess-1.3/board-shapes/source')
from lib import *; import numpy as np
s=reset(); world(0); s.view_settings.view_transform='Raw'; s.view_settings.look='None'; s.render.film_transparent=True; s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False
d=np.load(sys.argv[1]); me=bpy.data.meshes.new('a'); me.from_pydata(d['v'].tolist(),[],d['t'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new('a',me); bpy.context.collection.objects.link(o)
o.matrix_world=Matrix.Rotation(math.radians(float(sys.argv[2])),4,'Z')
S=1100; c=camera((.12,-20,.98+20*math.tan(math.radians(4))),(.12,0,.98),50); c.data.type='ORTHO'; c.data.ortho_scale=2.15
s.render.resolution_x=s.render.resolution_y=S; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'; s.cycles.pixel_filter_type='BOX'; s.cycles.filter_width=.01
def go(name,sock,spp):
    g=G(name); e=g.n('ShaderNodeEmission'); g.l(e.outputs[0],g.out.inputs[0]); 
    if sock=='AO': a=g.n('ShaderNodeAmbientOcclusion',samples=8); a.inputs['Distance'].default_value=.22; q=a.outputs['Color']
    else: q=g.n('ShaderNodeNewGeometry').outputs[sock]
    if sock=='Normal': m=g.n('ShaderNodeVectorMath',operation='MULTIPLY_ADD'); m.inputs[1].default_value=(.5,)*3; m.inputs[2].default_value=(.5,)*3; g.l(q,m.inputs[0]); q=m.outputs[0]
    if sock=='Position': m=g.n('ShaderNodeVectorMath',operation='ADD'); m.inputs[1].default_value=(5,)*3; g.l(q,m.inputs[0]); q=m.outputs[0]
    g.l(q,e.inputs[0]); me.materials.clear(); me.materials.append(g.m); s.cycles.samples=spp; s.render.filepath=f'/tmp/{name}.exr'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(f'/tmp/{name}.exr'); a=np.empty(S*S*4,'f4'); im.pixels.foreach_get(a); np.save(f'archer/{name}.npy',a.reshape(S,S,4)[::-1])
go('nrm','Normal',1); go('pos','Position',1); go('ao','AO',24)
