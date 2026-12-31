import sys; sys.path.insert(0,'/mnt/project-files/prism-chess-1.3/board-shapes/source')
from lib import *; import numpy as np
s=reset(); world(.8,(.12,.13,.15),(.4,.42,.46)); d=np.load(sys.argv[1]); me=bpy.data.meshes.new('a'); me.from_pydata(d['v'].tolist(),[],d['t'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
g=G('m'); p=g.n('ShaderNodeBsdfPrincipled'); g.l(p.outputs[0],g.out.inputs[0]); ao=g.n('ShaderNodeAmbientOcclusion',samples=4,only_local=True); ao.inputs['Distance'].default_value=.12; g.l(g.ramp(ao.outputs['AO'],[(.2,(.10,.11,.13)),(.85,(.42,.41,.40))]),p.inputs['Base Color']); pset(p,Roughness=.35,Coat_Weight=.3); me.materials.append(g.m)
for i,a in enumerate((-22,20,0,180-0,145)):
    o=bpy.data.objects.new('a',me); bpy.context.collection.objects.link(o); m=Matrix.Scale(-1,4,(1,0,0)) if i==4 else Matrix(); a={4:32+0}.get(i,a)
    if i==4: m=Matrix.Rotation(math.radians(38),4,'Z')@Matrix.Scale(-1,4,(0,1,0))   # as seen on the cover: left-handed, aiming away to the right
    else: m=Matrix.Rotation(math.radians(a),4,'Z')
    o.matrix_world=Matrix.Translation((i*2.0,0,0))@m
area((-4,-6,7),(4,0,1),2.5,1300); area((14,-3,4),(4,0,1),3,500)
if len(sys.argv)>3:
    x,z,w=map(float,sys.argv[3].split(',')); c=camera((x,-20,z+.8),(x,0,z),50); c.data.type='ORTHO'; c.data.ortho_scale=w; render(sys.argv[2],900,900,24); sys.exit()
c=camera((4.05,-20,1.6),(4.05,0,.97),50); c.data.type='ORTHO'; c.data.ortho_scale=10.4; render(sys.argv[2],2000,440,20)
