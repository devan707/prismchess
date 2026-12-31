# keepmain.py IN.glb OUT.glb : keeps only the largest connected part of a model (Ludo sometimes adds stray floating pieces)
import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save; from comps import load,comps
j,b,P,I=load(sys.argv[1]); L=comps(P,I); c=np.bincount(L).argmax(); k=L==c; m=np.cumsum(k)-1; J=m[I[k[I].all(1)]].astype('u4')
parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]
for n,w in(('POSITION',3),('NORMAL',3),('TEXCOORD_0',2)):
    a=j['accessors'][pr['attributes'][n]]; d=np.frombuffer(parts[a['bufferView']],'f4',a['count']*w,a.get('byteOffset',0)).reshape(-1,w)[k]; parts[a['bufferView']]=d.tobytes(); a['byteOffset']=0; a['count']=len(d); a['min']=d.min(0).tolist(); a['max']=d.max(0).tolist()
a=j['accessors'][pr['indices']]; parts[a['bufferView']]=J.tobytes(); a['count']=J.size; a['byteOffset']=0; a.pop('min',0); a.pop('max',0); a['max']=[int(J.max())]; a['min']=[0]; save(sys.argv[2],j,parts); print('kept',k.sum(),'of',len(k))
