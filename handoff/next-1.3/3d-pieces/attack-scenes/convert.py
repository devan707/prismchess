# convert.py IN.glb OUT.glb [white|black] [texture size]  : lighter copy for the web, and the black side made from the white model.
import struct,json,sys,io
import numpy as np
from PIL import Image
from scipy import ndimage as nd
def read(p):
    d=open(p,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; return json.loads(d[20:20+n]),d[20+n+8:]
def save(p,j,parts):
    out=b''
    for v,b in zip(j['bufferViews'],parts):
        out+=b'\0'*(-len(out)%4); v['byteOffset']=len(out); v['byteLength']=len(b); out+=b
    out+=b'\0'*(-len(out)%4); j['buffers']=[{'byteLength':len(out)}]; s=json.dumps(j,separators=(',',':')).encode(); s+=b' '*(-len(s)%4)
    open(p,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(s)+8+len(out))+struct.pack('<II',len(s),0x4E4F534A)+s+struct.pack('<II',len(out),0x004E4942)+out)
def places(j,b,S):  # which point of the model each spot of the picture covers
    pr=j['meshes'][0]['primitives'][0]
    def arr(i,t,k): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; return np.frombuffer(b,t,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    P=arr(pr['attributes']['POSITION'],'<f4',3); U=arr(pr['attributes']['TEXCOORD_0'],'<f4',2)*S; a=j['accessors'][pr['indices']]; I=arr(pr['indices'],{5125:'<u4',5123:'<u2'}[a['componentType']],1).reshape(-1,3)
    out=np.zeros((S,S,3),'f4'); hit=np.zeros((S,S),bool)
    for t in I:
        u=U[t]; x0,y0=np.floor(u.min(0)).astype(int); x1,y1=np.ceil(u.max(0)).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,S-1),min(y1,S-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(u[1,1]-u[2,1])*(u[0,0]-u[2,0])+(u[2,0]-u[1,0])*(u[0,1]-u[2,1])
        if abs(d)<1e-9 or X.size==0: continue
        w0=((u[1,1]-u[2,1])*(X-u[2,0])+(u[2,0]-u[1,0])*(Y-u[2,1]))/d; w1=((u[2,1]-u[0,1])*(X-u[2,0])+(u[0,0]-u[2,0])*(Y-u[2,1]))/d; w2=1-w0-w1; m=(w0>-.02)&(w1>-.02)&(w2>-.02)
        if not m.any(): continue
        yy,xx=Y[m].astype(int),X[m].astype(int); out[yy,xx]=w0[m][:,None]*P[t[0]]+w1[m][:,None]*P[t[1]]+w2[m][:,None]*P[t[2]]; hit[yy,xx]=1
    i=nd.distance_transform_edt(~hit,return_distances=False,return_indices=True); return out[i[0],i[1]]
def noise(P,f,seed):  # smooth noise in the solid stone, so veins run through it and never break at a seam
    g=np.random.default_rng(seed).random((32,32,32)); return nd.map_coordinates(g,((P*f+7.3)%32).reshape(-1,3).T,order=1,mode='grid-wrap').reshape(P.shape[:-1])
def veins(P):
    warp=np.stack([noise(P,5,k)-.5 for k in(1,2,3)],-1)*.22+np.stack([noise(P,13,k)-.5 for k in(4,5,6)],-1)*.06; Q=P+warp
    return (np.exp(-(np.abs(noise(Q,3.1,11)-.5)/.0075)**1.2)*np.clip(noise(P,4,12)*2.4-.75,0,1)+.55*np.exp(-(np.abs(noise(Q,6.3,13)-.5)/.007)**1.2)*np.clip(noise(P,5,14)*2.6-1.1,0,1)).clip(0,1)
def black(im,P):   # dark stone with a hint of green and thin pale veins
    l=nd.gaussian_filter(np.asarray(im.convert('RGB')).astype(float).mean(2)/255,1.5); l=np.asarray(Image.fromarray((l*255).astype('uint8')).resize((P.shape[1],P.shape[0]),Image.LANCZOS)).astype(float)/255
    v=veins(P)[...,None]*.75
    base=np.array([.085,.108,.102])*(.72+.5*noise(P,6,15)+.18*noise(P,25,16))[...,None]*np.clip(.45+.7*l,0,1.1)[...,None]
    return Image.fromarray(((base*(1-v)+np.array([.60,.68,.65])*v).clip(0,1)*255).astype('uint8'))
if __name__=='__main__':
    src,dst,side=sys.argv[1:4]; S=int(sys.argv[4]) if len(sys.argv)>4 else 1024
    j,b=read(src); parts=[b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in j['bufferViews']]; m=j['materials'][0]; col=j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    for i,im in enumerate(j['images']):
        p=Image.open(io.BytesIO(parts[im['bufferView']])).convert('RGB')
        if i==col and side=='black': p=black(p,places(j,b,S))
        if i==col and side=='white':   # same clean white for every piece
            a=np.asarray(p).astype(float)/255; l=a.mean(2,keepdims=True); m_=np.percentile(l,80); a=(l+(a-l)*.35)*(.84/m_); a=.84-(.84-a)*np.where(a<.84,1.15,1); p=Image.fromarray((a.clip(0,.92)*255).astype('uint8')).resize((S,S),Image.LANCZOS); v=nd.gaussian_filter(veins(places(j,b,S)),.7)[...,None]*.42; p=Image.fromarray((np.asarray(p)*(1-v)+np.array([112,120,124])*v).astype('uint8'))
        p=p.resize((S,S),Image.LANCZOS); o=io.BytesIO(); p.save(o,'JPEG',quality=88 if i==col else 84); parts[im['bufferView']]=o.getvalue(); im['mimeType']='image/jpeg'
    save(dst,j,parts); print(dst,sum(map(len,parts)))
