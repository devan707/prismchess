import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save
j,b=read('/home/user/drive/ludo_winged-boot_original.glb'); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]; A=pr['attributes']
def arr(i,t,c): a=j['accessors'][i]; return np.frombuffer(parts[a['bufferView']],t,a['count']*c,a.get('byteOffset',0)).reshape(-1,c)
P,N,U=arr(A['POSITION'],'<f4',3),arr(A['NORMAL'],'<f4',3),arr(A['TEXCOORD_0'],'<f4',2); I=arr(pr['indices'],{5125:'<u4',5123:'<u2'}[j['accessors'][pr['indices']]['componentType']],1).reshape(-1,3).astype('u4')
w=(P[:,1]>.0)&(((P[:,2]<-.168)&(P[:,0]<-.04))|(P[:,0]<-.099)); T=I[w[I].any(1)]; print('wing',len(T),'of',len(I))
n=len(P); m=np.array([-1,1,1]); used,inv=np.unique(T,return_inverse=True); T=inv.reshape(-1,3)[:,::-1]+n
P2=P[used]*m+[-.006,0,0]; P=np.vstack([P,P2]).astype('<f4'); N=np.vstack([N,N[used]*m]).astype('<f4'); U=np.vstack([U,U[used]]).astype('<f4'); I=np.vstack([I,T]).astype('<u4')
def put(i,d,ct): a=j['accessors'][i]; a.pop('byteOffset',0); a['count']=len(d) if d.ndim>1 else d.size; a['componentType']=ct; parts[a['bufferView']]=d.tobytes(); j['bufferViews'][a['bufferView']].pop('byteStride',0); return a
a=put(A['POSITION'],P,5126); a['min']=P.min(0).tolist(); a['max']=P.max(0).tolist(); put(A['NORMAL'],N,5126); put(A['TEXCOORD_0'],U,5126); a=put(pr['indices'],I.reshape(-1),5125); a.pop('min',0); a.pop('max',0); A.pop('TANGENT',None)
save('/root/w/boot2.glb',j,parts)
