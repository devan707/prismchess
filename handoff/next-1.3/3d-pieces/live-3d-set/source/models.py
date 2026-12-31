# models.py NAME TRIS : board copies of one piece with baked shade, and one dark stone picture for both copies
import sys,io,json,os,subprocess,tempfile,numpy as np
sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics')
from PIL import Image; from convert import read,save; from scipy import ndimage as nd
name,tris=sys.argv[1],int(sys.argv[2]); SRC='/mnt/project-files/prism-chess-cinematics/models/'; REPO=os.environ.get('REPO','/home/claude/prismchess')+'/src/assets/board3d/'; OUT=sys.argv[3]+'/'
os.makedirs(OUT,exist_ok=True)
def get(p):
    j,b=read(p); parts=[bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in j['bufferViews']]; pr=j['meshes'][0]['primitives'][0]; A=j['accessors']
    def arr(i,k):
        a=A[i]; v=j['bufferViews'][a['bufferView']]; T={5126:'<f4',5125:'<u4',5123:'<u2',5122:'<i2'}[a['componentType']]; w=(v.get('byteStride') or np.dtype(T).itemsize*k)//np.dtype(T).itemsize
        x=np.frombuffer(parts[a['bufferView']],T,a['count']*w if v.get('byteStride') is None else (len(parts[a['bufferView']])//np.dtype(T).itemsize)//w*w,a.get('byteOffset',0)).reshape(-1,w)[:a['count'],:k].astype('f8' if k>1 else 'u4')
        return x/(32767 if T=='<i2' else 65535) if a.get('normalized') else x
    at=pr['attributes']; return j,parts,arr(at['POSITION'],3),arr(at['NORMAL'],3),arr(at['TEXCOORD_0'],2),arr(pr['indices'],1).ravel()
def shade(P,N,I):
    t=tempfile.mkdtemp(); P.astype('f4').tofile(t+'/P'); N.astype('f4').tofile(t+'/N'); I.astype('u4').tofile(t+'/I'); subprocess.run(['node','ao.mjs',t],check=True); return np.fromfile(t+'/ao','f4')
def cross(P): # the king's cross, half as big again: from a player's seat it was too small to tell him from the queen
    if name!='king': return P
    P=P.copy(); y0=P[:,1].min(); H=P[:,1].max()-y0; y=(P[:,1]-y0)/H; m=(np.hypot(P[:,0],P[:,2])<.10*H)&(y>.80); k=1+.5*np.clip((y-.80)/.07,0,1)
    P[m,0]*=k[m]; P[m,2]*=1+(k[m]-1)*.35; P[m,1]+=.75*H*np.maximum(0,y[m]-.84); s=H/(P[:,1].max()-y0); P*=s; P[:,1]-=(P[:,1].max()+P[:,1].min())/2; return P
def weld(P): k=np.round(P*20000).astype('i8'); _,inv=np.unique(k,axis=0,return_inverse=True); return inv.ravel()
def mean(v,w,n): return np.bincount(w,v,n)/np.maximum(1,np.bincount(w,minlength=n))
def bulge(P,N,I): # above 0 where the surface sticks out, like a rim, below 0 in a groove
    w=weld(P); n=w.max()+1; T=w[I.reshape(-1,3)]; Q=np.stack([mean(P[:,k],w,n) for k in range(3)],1); M=np.stack([mean(N[:,k],w,n) for k in range(3)],1); M/=np.linalg.norm(M,axis=1,keepdims=True)+1e-9
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); d=Q[e[:,0]]-Q[e[:,1]]; L=np.linalg.norm(d,axis=1)+1e-9; c=np.bincount(e[:,0],(d*M[e[:,0]]).sum(1)/L,n)/np.maximum(1,np.bincount(e[:,0],minlength=n))
    return c[w]
def write(path,j0,P,N,U,I,ao,tex=()): # the shade travels in the spare fourth number of each normal
    parts=[]; J={'asset':{'version':'2.0'},'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'bufferViews':[],'accessors':[],'materials':[{'pbrMetallicRoughness':{}}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}]}
    def add(d,ct,typ,stride=None,norm=True,**k): J['bufferViews'].append({'buffer':0,**({'byteStride':stride} if stride else {})}); parts.append(d.tobytes()); J['accessors'].append({'bufferView':len(parts)-1,'byteOffset':0,'componentType':ct,'count':len(d),'type':typ,**({'normalized':True} if norm else {}),**k})
    p=np.zeros((len(P),4),'<i2'); p[:,:3]=np.round(P*32767); m=np.zeros((len(P),4),'<i2'); m[:,:3]=np.round((N/np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True))).clip(-1,1)*32767); m[:,3]=np.round(ao.clip(0,1)*32767)
    add(p,5122,'VEC3',8,min=p[:,:3].min(0).tolist(),max=p[:,:3].max(0).tolist()); add(m,5122,'VEC3',8); add(np.round(U*65535).astype('<u2'),5123,'VEC2',4); add(I.astype('<u2'),5123,'SCALAR',norm=False)
    if tex:
        J['images']=[];J['textures']=[]
        for key,mime,b in tex:
            J['bufferViews'].append({'buffer':0}); parts.append(b); J['images'].append({'mimeType':mime,'bufferView':len(parts)-1}); J['textures'].append({'source':len(J['images'])-1}); r={'index':len(J['textures'])-1}
            if key=='normal': J['materials'][0]['normalTexture']=r
            else: J['materials'][0]['pbrMetallicRoughness']['metallicRoughnessTexture']=r
    save(path,J,parts); return os.path.getsize(path)
# ---- the copy on the board
j,parts,P,N,U,I=get(SRC+name+'_white.glb')
t=tempfile.mkdtemp(); np.concatenate([P,N,U],1).astype('f4').tofile(t+'/v'); I.astype('u4').tofile(t+'/i'); print(subprocess.run(['node','simp.mjs',t,str(tris)],capture_output=True,text=True).stdout.strip())
I2=np.fromfile(t+'/o','u4'); used,inv=np.unique(I2,return_inverse=True); P2,N2,U2,I2=P[used],N[used],U[used],inv.ravel(); P2=cross(P2); a2=shade(P2,N2,I2); s1=write(OUT+name+'_far.glb',None,P2,N2,U2,I2,a2)
# ---- the finer copy: as it was, with the shade added and without the white marble picture that crystal never shows
j,parts,P,N,U,I=get(os.environ.get('NEAR',REPO)+name+'.glb'); P=cross(P); a=shade(P,N,I); M=j['materials'][0]; img=lambda r:(j['images'][j['textures'][r['index']]['source']]['mimeType'],parts[j['images'][j['textures'][r['index']]['source']]['bufferView']])
s2=write(OUT+name+'.glb',None,P,N,U,I,a,[('normal',*img(M['normalTexture'])),('rough',*img(M['pbrMetallicRoughness']['metallicRoughnessTexture']))])
np.savez(OUT+name+'.npz',P=P,N=N,U=U,I=I,ao=a,bulge=bulge(P,N,I))
print(name,len(P2),len(I2)//3,s1,s2,'shade',np.percentile(a,[5,50,95]).round(2))
