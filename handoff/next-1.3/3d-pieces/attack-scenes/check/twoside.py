# twoside.py IN OUT STRETCH : keeps the carved front, thickens it and gives the back the same carving
import sys,struct,json,numpy as np
sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save
src,dst,k=sys.argv[1],sys.argv[2],float(sys.argv[3]); j,b=read(src); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]
def arr(i,t,c): a=j['accessors'][i]; o=a.get('byteOffset',0); return np.frombuffer(parts[a['bufferView']],t,a['count']*c,o).reshape(-1,c)
A=pr['attributes']; print(A,[j['accessors'][i]['componentType'] for i in A.values()]); P=arr(A['POSITION'],'<f4',3).copy(); N=arr(A['NORMAL'],'<f4',3).copy(); U=arr(A['TEXCOORD_0'],'<f4',2).copy(); I=arr(pr['indices'],{5125:'<u4',5123:'<u2'}[j['accessors'][pr['indices']]['componentType']],1).reshape(-1,3).astype('u4')
top=P[(P[:,1]>-.15)&(P[:,1]<.35)]; zb,zf=top[:,2].min(),top[:,2].max(); zc=zb+.12*(zf-zb); print('wall z',zb,zf)
I=I[(P[I][:,:,2]>zc).any(1)]; Q=P.copy(); Q[:,2]=np.maximum(P[:,2],zc); Q[:,2]=(Q[:,2]-zc)*k; M=N/np.array([1,1,k]); M/=np.linalg.norm(M,axis=1,keepdims=True)
R=Q*[1,1,-1]; S=M*[1,1,-1]; R[:,0]*=-1; S[:,0]*=-1; n=len(Q)
Q=np.vstack([Q,R]).astype('<f4'); M=np.vstack([M,S]).astype('<f4'); U=np.vstack([U,U]).astype('<f4'); I=np.vstack([I,I+n]).astype('<u4')
def put(i,d,ct): a=j['accessors'][i]; a.pop('byteOffset',0); a['count']=len(d) if d.ndim>1 else d.size; a['componentType']=ct; parts[a['bufferView']]=d.tobytes(); j['bufferViews'][a['bufferView']].pop('byteStride',0); return a
a=put(A['POSITION'],Q,5126); a['min']=Q.min(0).tolist(); a['max']=Q.max(0).tolist(); put(A['NORMAL'],M,5126); put(A['TEXCOORD_0'],U,5126); a=put(pr['indices'],I.reshape(-1),5125); a.pop('min',0); a.pop('max',0)
for t in ('TANGENT',): A.pop(t,None)
print(len({j['accessors'][i]['bufferView'] for i in list(A.values())+[pr['indices']]}),'views'); save(dst,j,parts); print(Q.min(0),Q.max(0),len(I))
