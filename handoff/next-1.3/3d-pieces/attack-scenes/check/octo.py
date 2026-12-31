import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save
j,b=read('/home/user/drive/ludo_octopus_original.glb'); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]; A=pr['attributes']
def arr(i,t,c): a=j['accessors'][i]; return np.frombuffer(parts[a['bufferView']],t,a['count']*c,a.get('byteOffset',0)).reshape(-1,c)
P=arr(A['POSITION'],'<f4',3).astype(float).copy(); N=arr(A['NORMAL'],'<f4',3).astype(float).copy(); I=arr(pr['indices'],{5125:'<u4',5123:'<u2'}[j['accessors'][pr['indices']]['componentType']],1).reshape(-1,3).astype(int)
f=np.load('/root/w/lv.npy')==1; zc,k,yy=map(float,sys.argv[1:4])
hy=np.clip((P[:,1]-.0)/.12,0,1); kk=1.3+(k-1.3)*hy
P[f,2]=zc+(P[f,2]-.436)*kk[f]; P[f,1]+=yy
g=~f; w=np.clip((-.13-P[:,2])/.1,0,1); w=w*w*(3-2*w); y2=-.03+(P[:,1]+.03)*.55; Q=P.copy(); Q[:,2]=np.where(P[:,2]<-.13,-.13+(P[:,2]+.13)*.62,P[:,2]); Q[:,1]=P[:,1]*(1-w)+y2*w; m=g&(P[:,1]>-.12); P[m]=Q[m]
# normals again, shared by vertices at the same spot and close in direction
F=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); V=np.zeros_like(P); [np.add.at(V,I[:,q],F) for q in range(3)]; _,u=np.unique(np.round(P,5),axis=0,return_inverse=True); u=u.reshape(-1); S=np.zeros((u.max()+1,3)); np.add.at(S,u,V); V=S[u]; V/=np.linalg.norm(V,axis=1,keepdims=True)+1e-12
V=np.where((V*N).sum(1,keepdims=True)<-.2,N,V); s=np.r_[[P.min(0)],[P.max(0)]]; P-=[ (s[0,0]+s[1,0])/2,0,0]; h=s[1,1]-s[0,1]; P[:,1]-=(s[0,1]+s[1,1])/2; P/=h
P=P.astype('<f4'); V=V.astype('<f4')
def put(i,d): a=j['accessors'][i]; a.pop('byteOffset',0); parts[a['bufferView']]=d.tobytes(); j['bufferViews'][a['bufferView']].pop('byteStride',0); return a
a=put(A['POSITION'],P); a['min']=P.min(0).tolist(); a['max']=P.max(0).tolist(); put(A['NORMAL'],V); A.pop('TANGENT',None); save('/root/w/octo.glb',j,parts); print(P.min(0),P.max(0))
