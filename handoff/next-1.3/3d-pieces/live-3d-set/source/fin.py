# fin.py NAME(king-1) GENDIR OUTDIR NEAR FAR : near and far copies, and the dark marble picture
import sys,os,json,subprocess,tempfile,numpy as np,xatlas
src=open('models.py').read(); a,b=src.index('def shade('),src.index('# ---- the copy on the board')
sys.path.insert(0,'/mnt/project-files/prism-chess-cinematics'); from convert import save
from PIL import Image; from scipy import ndimage as nd
full,G,OUT,nN,nF=sys.argv[1],sys.argv[2]+'/',sys.argv[3]+'/',int(sys.argv[4]),int(sys.argv[5]); name=full.split('-')[0]; os.makedirs(OUT,exist_ok=True)
exec(src[a:b])
def simp(P,N,U,I,n):
    t=tempfile.mkdtemp(); np.concatenate([P,N,U],1).astype('f4').tofile(t+'/v'); I.astype('u4').ravel().tofile(t+'/i'); print(subprocess.run(['node','simp.mjs',t,str(n)],capture_output=True,text=True).stdout.strip()); I2=np.fromfile(t+'/o','u4'); used,inv=np.unique(I2,return_inverse=True); return P[used],N[used],U[used],inv.ravel()
z=np.load(G+full+'_raw.npz'); P,N,I=z['P'].astype('f8'),z['N'].astype('f8'),z['I']; H=P[:,1].max()
P,N,_,I=simp(P,N,np.zeros((len(P),2)),I,nN)
at=xatlas.Atlas(); at.add_mesh(P.astype('f4'),I.reshape(-1,3).astype('u4'),N.astype('f4')); po=xatlas.PackOptions(); po.padding=3; po.resolution=512; co=xatlas.ChartOptions(); co.max_cost=8.0; co.normal_deviation_weight=1.0; at.generate(co,po); vm,I2,U=at[0]; print('charts',at.chart_count,'verts',len(P),'->',len(vm))
P,N,I=P[vm],N[vm],I2.ravel().astype('u4'); U=U.astype('f8')
def put(P,N): # where the game expects it: in the middle, height 1, the king a quarter turn back
    Q=P.copy(); Q[:,1]-=H/2; Q/=H; M=N.copy()
    if name=='king': Q=np.stack([-Q[:,2],Q[:,1],Q[:,0]],1); M=np.stack([-M[:,2],M[:,1],M[:,0]],1)
    return Q,M
ao=shade(P,N,I); Q,M=put(P,N); s2=write(OUT+name+'.glb',None,Q,M,U,I,ao)
P2,N2,U2,I2=simp(P,N,U,I,nF); a2=shade(P2,N2,I2); Q2,M2=put(P2,N2); s1=write(OUT+name+'_far.glb',None,Q2,M2,U2,I2,a2)
# ---- dark marble, solid through and through, so it has no seams
S=512; rng=np.random.default_rng(7); T=rng.random((48,48,48)).astype('f4')
def noise(p): return nd.map_coordinates(T,(p.T%47),order=1,mode='wrap')
def fbm(p,o=4): return sum(noise(p*2.03**k+k*7.7)*.5**k for k in range(o))/sum(.5**k for k in range(o))
bu=bulge(P,N,I); val=np.concatenate([P,ao[:,None],bu[:,None]],1); out=np.zeros((S,S,5),'f4'); hit=np.zeros((S,S),bool); UU=U*S
for t in I.reshape(-1,3).astype(int):
    u=UU[t]; x0,y0=np.maximum(np.floor(u.min(0)-1).astype(int),0); x1,y1=np.minimum(np.ceil(u.max(0)+1).astype(int),S-1); d=(u[1,1]-u[2,1])*(u[0,0]-u[2,0])+(u[2,0]-u[1,0])*(u[0,1]-u[2,1])
    if abs(d)<1e-9 or x1<x0 or y1<y0: continue
    X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); w0=((u[1,1]-u[2,1])*(X-u[2,0])+(u[2,0]-u[1,0])*(Y-u[2,1]))/d; w1=((u[2,1]-u[0,1])*(X-u[2,0])+(u[0,0]-u[2,0])*(Y-u[2,1]))/d; w2=1-w0-w1; m=(w0>-.05)&(w1>-.05)&(w2>-.05)
    if m.any(): yy,xx=Y[m].astype(int),X[m].astype(int); out[yy,xx]=w0[m][:,None]*val[t[0]]+w1[m][:,None]*val[t[1]]+w2[m][:,None]*val[t[2]]; hit[yy,xx]=1
i=nd.distance_transform_edt(~hit,return_distances=False,return_indices=True); out=out[i[0],i[1]]; p=out[...,:3].reshape(-1,3); A=out[...,3].clip(0,1)[...,None]; B=nd.gaussian_filter(out[...,4],.6)[...,None]
warp=np.stack([fbm(p*3+11),fbm(p*3+23),fbm(p*3+37)],1)-.5; v1=np.abs(fbm(p*2.6+warp*2.4+3)-.5); v2=np.abs(fbm(p*5.5+warp*3+19)-.5); cloud=fbm(p*4+warp)
vein=np.exp(-(v1/.0075)**2)*.8*(cloud>.42)+np.exp(-(v2/.006)**2)*.35*(cloud>.5); l=(.035+.07*(cloud-.3).clip(0,1)).reshape(S,S,1); vein=vein.reshape(S,S,1)
stone=np.array([.270,.292,.292])*(.62+3.4*l)+vein*np.array([.20,.215,.21]); c=stone*(.30+.70*A**1.25)+np.array([.62,.72,.70])*(B.clip(.06,.42)-.06)*.95
Image.fromarray((c.clip(0,1)*255).astype('u1')).save(OUT+name+'_dark.jpg',quality=84,optimize=True,progressive=True)
np.savez(OUT+name+'.npz',P=P,I=I); print(full,'near',len(P),len(I)//3,s2,'far',len(P2),len(I2)//3,s1,'jpg',os.path.getsize(OUT+name+'_dark.jpg'))
