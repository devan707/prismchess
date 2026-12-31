# pack.py IN.glb OUT.glb : same model, smaller file. Positions, normals and picture places as 16-bit whole numbers, corners as 16-bit.
import sys,io,numpy as np; from PIL import Image; from convert import read,save
j,b=read(sys.argv[1]); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]; A=j['accessors']; Q=int(sys.argv[3]) if len(sys.argv)>3 else 82
def arr(i,t,k): a=A[i]; return np.frombuffer(parts[a['bufferView']],t,a['count']*k,a.get('byteOffset',0)).reshape(-1,k)
def put(i,d,ct,norm):
    a=A[i]; s=d.shape[1]; w=4*((s*2+3)//4)//2; o=np.zeros((len(d),w),d.dtype); o[:,:s]=d; v=a['bufferView']; parts[v]=o.tobytes(); j['bufferViews'][v]={'buffer':0,'byteStride':w*2} if norm else {'buffer':0}; a['componentType']=ct; a['byteOffset']=0
    if norm: a['normalized']=True
P,N,U=(arr(pr['attributes'][k],'f4',n) for k,n in(('POSITION',3),('NORMAL',3),('TEXCOORD_0',2))); I=arr(pr['indices'],'u4',1)
assert len(P)<65536 and abs(P).max()<=1 and U.min()>=0 and U.max()<=1 and len({A[i]['bufferView'] for i in[*pr['attributes'].values(),pr['indices']]})==4
put(pr['attributes']['POSITION'],np.round(P*32767).astype('i2'),5122,1); put(pr['attributes']['NORMAL'],np.round(N.clip(-1,1)*32767).astype('i2'),5122,1); put(pr['attributes']['TEXCOORD_0'],np.round(U*65535).astype('u2'),5123,1)
I=I[:len(I)//3*3].astype('u2'); parts[A[pr['indices']]['bufferView']]=I.tobytes(); A[pr['indices']]['componentType']=5123; j['bufferViews'][A[pr['indices']]['bufferView']]={'buffer':0}
for im in j['images']:
    p=Image.open(io.BytesIO(parts[im['bufferView']])); o=io.BytesIO(); p.save(o,'JPEG',quality=Q,optimize=True,progressive=True); parts[im['bufferView']]=min(o.getvalue(),parts[im['bufferView']],key=len)
for k in('POSITION',): a=A[pr['attributes'][k]]; a['min']=(P.min(0)*32767).round().astype(int).tolist(); a['max']=(P.max(0)*32767).round().astype(int).tolist()
j['extensionsUsed']=j['extensionsRequired']=['KHR_mesh_quantization']; save(sys.argv[2],j,parts); print(sys.argv[2],sum(map(len,parts)))
