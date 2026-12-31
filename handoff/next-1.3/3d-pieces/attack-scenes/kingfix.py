# kingfix.py IN.glb OUT.glb : Ludo added a stray block behind the king's cross; press it flat into the back of the cross
import sys,numpy as np; sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import read,save
j,b=read(sys.argv[1]); parts=[bytearray(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]
def arr(n): a=j['accessors'][pr['attributes'][n]]; return np.frombuffer(parts[a['bufferView']],'f4',a['count']*3,a.get('byteOffset',0)).reshape(-1,3)
P=arr('POSITION'); N=arr('NORMAL'); P=P if P.flags.writeable else P.copy()
top=(P[:,1]>.476)&(np.hypot(P[:,0],P[:,2])<.12); q=P[top][:,[0,2]]; c=(q.min(0)+q.max(0))/2
arm=(P[:,1]>.38)&(P[:,1]<.43)&(np.hypot(P[:,0],P[:,2])<.12); best=None
for t in np.radians(np.arange(0,90,.5)):   # the cross is widest along A; find it from the top arm, which has no stray block
    A=np.array([np.cos(t),-np.sin(t)]); w=np.ptp(q@np.array([np.sin(t),np.cos(t)]))
    if best is None or w<best[0]: best=(w,t,A)
w,t,A=best; B=-np.array([np.sin(t),np.cos(t)]); back=(q@B).max(); cb=((q@B).max()+(q@B).min())/2; ca=((q@A).max()+(q@A).min())/2
arms=arm&(np.abs(P[:,[0,2]]@A-ca)>.055); print('angle',np.degrees(t),'thick',w,'back of top arm',back,'arms back',np.percentile(P[arms][:,[0,2]]@B,[1,50,99]),'centre',ca,cb)
n0=float(sys.argv[3]) if len(sys.argv)>3 else back
xz=P[:,[0,2]]; a=xz@A-ca; n=xz@B; L=(n>n0)&(P[:,1]>.325)&(P[:,1]<.485)&(np.abs(a)<.06)&(np.hypot(P[:,0],P[:,2])<.12)
print('moved',L.sum()); s=1-.55*np.clip((n[L]-n0)/.02,0,1); P[L,1]=.403+(P[L,1]-.403)*s; na=a[L]*s+ca; nn=n0+(n[L]-n0)*.03; xz2=na[:,None]*A+nn[:,None]*B; P[L,0]=xz2[:,0]; P[L,2]=xz2[:,1]
m=np.array([B[0],0,B[1]]); N[L]=m
save(sys.argv[2],j,[bytes(p) for p in parts])
