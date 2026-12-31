# prismpiece.py : the Prism piece for the Marble set: the wizard's staff crystal on a steel base. Hazy pastel, no stripes.
import sys; from v4 import *
N=512*3; Z=3; yy,xx=np.mgrid[0:N,0:N]/Z
def poly(p): z=Image.new('L',(N,N),0); ImageDraw.Draw(z).polygon([(x*Z,y*Z) for x,y in p],fill=255); return np.asarray(z)/255.
T=(256,22); L=(112,236); R_=(400,236); B=(256,392); A1=(196,262); A2=(322,262); 
F=[([T,L,A1],1.06,.42),([T,A1,A2],1.0,.20),([T,A2,R_],.80,.10),([B,L,A1],.80,.06),([B,A1,A2],.92,.16),([B,A2,R_],.62,0)]
im=np.zeros((N,N,3)); al=np.zeros((N,N)); u=(xx-112)/288
for i,(p,t,m) in enumerate(F):
    a=poly(p); c=haze(np.clip(u*1.0+(.10 if i in(3,4,5) else -.02)-.12*(yy-236)/200,0,1),np.full((N,N),m+.10))*t; im=im*(1-a[...,None])+c*a[...,None]; al=np.maximum(al,a)
ln=Image.new('L',(N,N),0); d=ImageDraw.Draw(ln)
for a,b in((T,A1),(T,A2),(B,A1),(B,A2),(L,A1),(A1,A2),(A2,R_)): d.line([(a[0]*Z,a[1]*Z),(b[0]*Z,b[1]*Z)],fill=235,width=9)
l=np.asarray(ln)/255.*al; im=im+(250-im)*l[...,None]*.85
gl=np.exp(-(((xx-196)/26)**2+((yy-168)/60)**2)); im=im+(255-im)*(gl*.45*al)[...,None]
# base: two turned steel rings and a cup
def rrm(x0,y0,x1,y1,r): z=Image.new('L',(N,N),0); ImageDraw.Draw(z).rounded_rectangle((x0*Z,y0*Z,x1*Z,y1*Z),r*Z,fill=255); return np.asarray(z)/255.
parts=[poly([(204,352),(308,352),(330,398),(182,398)]),rrm(160,408,352,442,14),rrm(124,452,388,488,8)]; ink=np.zeros((N,N))
o=np.zeros((N,N,4))
def comp(c,a): global o; A=a[...,None]; o[...,:3]=o[...,:3]*(1-A)+c*A; o[...,3]=np.maximum(o[...,3],a)
def outline(m,w): return np.clip(w*Z+.5-nd.distance_transform_edt(m<.5),0,1)
BK=np.array([8,11,15.])*np.ones((N,N,3))
for m in parts: comp(BK,outline(m,10))
for m in parts:
    dd=nd.distance_transform_edt(m>.5)/Z; v=(yy-yy[m>.5].min())/(np.ptp(yy[m>.5])+1); c=(np.array([214,220,228.])*(1.08-.42*v)[...,None])*(.72+.28*np.clip(dd/7,0,1))[...,None]; comp(c.clip(0,255),m)
comp(BK,outline(al,11)); comp(im.clip(0,255),(al>.5)*1.)
q=Image.fromarray(np.dstack([o[...,:3],o[...,3]*255]).clip(0,255).astype('uint8')).resize((512,512),Image.LANCZOS); q.save('/mnt/project-files/ludo-prism-chess/set-7-marble/pieces/Y_prism.png',optimize=True); q.save('/home/user/pc/Y7.png')
