import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save
j,b=read('/home/user/drive/ludo_portal_original.glb'); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]; A=pr['attributes']
def arr(i,t,c): a=j['accessors'][i]; return np.frombuffer(parts[a['bufferView']],t,a['count']*c,a.get('byteOffset',0)).reshape(-1,c)
P,N,U=arr(A['POSITION'],'<f4',3),arr(A['NORMAL'],'<f4',3),arr(A['TEXCOORD_0'],'<f4',2); I=arr(pr['indices'],{5125:'<u4',5123:'<u2'}[j['accessors'][pr['indices']]['componentType']],1).reshape(-1,3).astype('u4')
Y=float(sys.argv[1]); zc=.03; up=(P[I][:,:,1]>Y).all(1); fr=(P[I][:,:,2]>zc).any(1); F=I[(P[I][:,:,1]>Y-.035).all(1)&fr]; keep=I[~(up&~fr)]
n=len(P); P2=P*[-1,1,-1]+[0,0,2*zc]; N2=N*[-1,1,-1]; P=np.vstack([P,P2]).astype('<f4'); N=np.vstack([N,N2]).astype('<f4'); U=np.vstack([U,U]).astype('<f4'); I=np.vstack([keep,F+n]).astype('<u4'); print(len(F),len(keep))
def put(i,d,ct): a=j['accessors'][i]; a.pop('byteOffset',0); a['count']=len(d) if d.ndim>1 else d.size; a['componentType']=ct; parts[a['bufferView']]=d.tobytes(); j['bufferViews'][a['bufferView']].pop('byteStride',0); return a
a=put(A['POSITION'],P,5126); a['min']=P.min(0).tolist(); a['max']=P.max(0).tolist(); put(A['NORMAL'],N,5126); put(A['TEXCOORD_0'],U,5126); a=put(pr['indices'],I.reshape(-1),5125); a.pop('min',0); a.pop('max',0); A.pop('TANGENT',None)
save('/root/w/portal2.glb',j,parts)
