# dknight.py : the dragon knight, drawn by hand. A chess knight's outline first (profile left, arched neck, turned base), a dragon second. Same three source colours as the other drawings.
import sys,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import splprep,splev
S=2400; f=S/1000; G=(0,60,42,255); IV=(255,246,226,255); GO=(201,160,72,255); SH=(222,214,186,255)
o=Image.new('RGBA',(S,S),(0,0,0,0))
def curve(p,closed=True,n=900):
    """p: points; a point given as (x,y,1) is a sharp corner"""
    P=[tuple(q) for q in p]; out=[]; idx=[i for i,q in enumerate(P) if len(q)>2 and q[2]]; N=len(P)
    if not idx: a=np.array([q[:2] for q in P],float); a=np.vstack([a,a[:1]]) if closed else a; t,_=splprep(a.T,s=0,per=closed,k=min(3,len(a)-1)); return np.array(splev(np.linspace(0,1,n),t)).T
    segs=[(idx[i],idx[(i+1)%len(idx)]) for i in range(len(idx))] if closed else list(zip(sorted(set([0]+idx+[N-1]))[:-1],sorted(set([0]+idx+[N-1]))[1:]))
    for a,b in segs:
        k=[]; i=a
        while True:
            k.append(P[i][:2]); 
            if i==b and len(k)>1: break
            i=(i+1)%N
        k=np.array(k,float)
        if len(k)==2: out.append(k)
        else: t,_=splprep(k.T,s=0,k=min(3,len(k)-1)); out.append(np.array(splev(np.linspace(0,1,120),t)).T)
    return np.vstack(out)
def shape(p,closed=True): m=Image.new('L',(S,S),0); ImageDraw.Draw(m).polygon([(x*f,y*f) for x,y in curve(p)],fill=255); return np.asarray(m)>128
def line(p,w):
    m=Image.new('L',(S,S),0); d=ImageDraw.Draw(m); c=curve(p,False); d0=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; u=np.linspace(0,d0[-1],400); xs,ys=np.interp(u,d0,c[:,0]),np.interp(u,d0,c[:,1]); r=np.interp(np.linspace(0,1,400),np.linspace(0,1,len(w)),w)/2*f
    for x,y,k in zip(xs*f,ys*f,r): d.ellipse((x-k,y-k,x+k,y+k),fill=255)
    return np.asarray(m)>128
def lay(m,c): L=Image.new('RGBA',(S,S),c); L.putalpha(Image.fromarray((m*255).astype('uint8'))); o.alpha_composite(L)
grow=lambda m,r: nd.distance_transform_edt(~m)<=r*f
OL=24
def part(m,c=IV,r=OL): lay(grow(m,r),G); lay(m,c)
c1=1
# ---- horns behind
horn2=shape([(500,170,c1),(570,106),(664,76),(742,44,c1),(722,112),(650,160),(560,200,c1)])
# ---- spines down the neck, big to small, pointing up and back
sp=[]
for (bx,by),(tx,ty),w in(((684,276),(802,240),72),((722,376),(842,358),70),((736,468),(846,474),64),((732,552),(832,574),58)):
    n=np.array([by-ty,tx-bx],float); n/=np.hypot(*n); a=(bx-n[0]*w/2,by-n[1]*w/2); b=(bx+n[0]*w/2,by+n[1]*w/2); mid=lambda p,q,k:((p[0]+q[0])/2-n[0]*k,(p[1]+q[1])/2-n[1]*k)
    sp.append(shape([(a[0]-40,a[1]+10,c1),a+(c1,),mid(a,(tx,ty),6),(tx,ty,c1),mid(b,(tx,ty),6),b+(c1,),(b[0]-40,b[1]+0,c1)]))
for m in sp: part(m)
part(horn2)
# ---- neck and head in one: the knight's silhouette with a dragon's long square jaw and a small nose horn
body=shape([(300,664,c1),(304,604),(334,530),(388,470),(440,418),(458,384,c1),(410,410),(356,424),(306,452),(250,474),(196,470),(164,446),(152,408),(158,366),(176,332,c1),(170,294),(186,250,c1),(218,274),(262,280,c1),(312,240),(366,196),(430,160),(500,146),(580,160),(654,210),(708,300),(736,404),(740,510),(724,600),(716,664,c1)])
part(body)
# ---- jaw line and mouth
lay(line([(178,420),(236,426),(312,406),(384,372),(436,330)],[13,16,16,15,5]),G)
for x,y,s in((224,426,1.15),(300,408,.9)): lay(shape([(x-15*s,y+2,c1),(x+15*s,y-3,c1),(x+2*s,y+38*s,c1)]),IV); lay(line([(x-15*s,y+4),(x+2*s,y+40*s),(x+16*s,y-1)],[8,8,8]),G)
lay(shape([(192,372,c1),(216,352),(244,356,c1),(222,378)]),G)
# cheek and neck plates
lay(line([(466,384),(522,360),(560,306),(562,250)],[17,17,14,4]),G)
for a,b,c in(((402,486),(472,496),(552,478)),((354,546),(440,562),(538,546)),((324,610),(424,628),(530,614))): lay(line([a,b,c],[15,13,3]),G)
# ---- the eye: a sharp slanted almond, left for the prism
eye=shape([(322,322,c1),(362,276),(480,250,c1),(474,296),(438,328),(384,340)]); part(eye,GO,r=13)
# ---- brow running back into the front horn, over everything
brow=shape([(300,282,c1),(352,228),(420,196),(492,190),(566,176),(650,140),(752,122,c1),(706,186),(626,228),(540,250),(470,256),(384,274,c1)]); part(brow,r=15)
lay(line([(560,212),(620,196),(680,166)],[3,9,3]),G)
import json; json.dump(dict(eye=[(322,322),(362,276),(480,250),(474,296),(438,328),(384,340)]),open('/home/user/pc/dk.json','w')); np.save('/home/user/pc/dk_eye.npy',eye&~grow(brow,15))
# ---- turned base
def row(x0,x1,y0,y1,r): m=Image.new('L',(S,S),0); ImageDraw.Draw(m).rounded_rectangle((x0*f,y0*f,x1*f,y1*f),r*f,fill=255); return np.asarray(m)>128
part(row(290,726,690,728,17)); part(shape([(300,752,c1),(716,752,c1),(752,796),(776,828),(770,858,c1),(246,858,c1),(240,828),(264,796)])); part(row(222,794,884,940,10))
q=o.resize((1000,1000),Image.LANCZOS); q.save('/mnt/project-files/ludo-prism-chess/raw/DK_hand.png')
t=Image.new('RGB',(1500,1000),(200,204,214)); t.paste(q,(0,0),q)
for z,x,y in((300,1080,40),(120,1080,380),(64,1250,380),(39,1350,380)): p=q.resize((z,z),Image.LANCZOS); t.paste(p,(x,y),p)
t.save('/home/user/pc/t.png')
