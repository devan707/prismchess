# dnlogo.py : app icons and logo marks for the dragon knight with the prism eye
import sys; from icons_app import *; from dkeye2 import eye_piece2
from ui2 import F
q0,EB=eye_piece2(); q1,_=eye_piece2(plain=1); q0.save('dn2_eye.png'); q1.save('dn2_plain.png'); BB=q0.getchannel('A').getbbox(); HEAD=None
def outlined(q,ol,c=(5,8,12)):
    p=ol+6; o=Image.new('RGBA',(q.width+2*p,q.height+2*p),(0,0,0,0)); o.paste(q,(p,p)); A=np.asarray(o.getchannel('A'))/255.; z=np.clip(ol+.5-nd.distance_transform_edt(A<.5),0,1); e=Image.fromarray(np.dstack([np.ones(A.shape+(3,))*np.array(c),np.maximum(z,A)*255]).astype('uint8')); e.alpha_composite(o); return e
def icon(tag,light,box=(0,0,1,1),w=768,dx=6,y=34):
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,yy=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.42,1.22,.90)); s.im*=(1-.55*ss(.3,1.1,np.hypot((x-512)/620,(yy-420)/640)))[...,None]
    if light: n=cloud(N,N,220,4); r=np.hypot((x-512)/520,(yy-430)/470); a=np.exp(-(r/1.08)**3.2)*(.90+.05*n); c=haze(np.clip((x-512)/1050+.5+.05*n,0,1),np.clip(.16+.34*np.exp(-(r/.5)**2),0,1)); s.im=s.im*(1-a[...,None]*.9)+c*a[...,None]*.95
    else: r=np.hypot((x-470)/520,(yy-420)/520); s.im=s.im*1.1+np.array([14,74,55.])*np.exp(-(r/.95)**2)[...,None]*.85+np.array([4,26,19.])    # quiet steel glow so the black outline shows
    s.pil(); q=(q1 if light else q0).crop(BB); bw,bh=q.size; q=q.crop((int(box[0]*bw),int(box[1]*bh),int(box[2]*bw),int(box[3]*bh))); q=q.resize((w,round(q.height*w/q.width)),Image.LANCZOS); e=outlined(q,10); s.p.alpha_composite(e,(int(512-e.width/2+dx),y)) if y>=0 else None; im=s.p.convert('RGB')
    return im
def rounded(im): N=1024; r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); return L
def tiny(k,light=0):
    """hand-tuned small version: tighter crop on the head, thicker outline, the eye is one clean coloured glint"""
    K=16; N=k*K; im=icon('t',light,box=(0,0,1,.56),w=1010,y=70); im=im.resize((N,N),Image.LANCZOS); return im.resize((k,k),Image.LANCZOS)
def tab(light=0,k=32):
    q0=globals()['q1' if light else 'q0']
    """browser tab: head only, the eye drawn larger as one clean two-colour glint, thicker outline"""
    q=q0.copy(); x0,y0,x1,y1=EB; cx,cy=(x0+x1)/2,(y0+y1)/2; w=(x1-x0)*1.42; h=(y1-y0)*1.75; H,W=q.size[1],q.size[0]; yy,xx=np.mgrid[0:H,0:W].astype(float); an=-.27; X=(xx-cx)*np.cos(an)+(yy-cy)*np.sin(an); Y=-(xx-cx)*np.sin(an)+(yy-cy)*np.cos(an)
    r=(np.abs(X)/(w/2))**1.5+(np.abs(Y)/(h/2))**1.5; a=np.asarray(q).astype(float).copy(); m=ss(1.62,1.52,r)[...,None] if 0 else np.clip((1.75-r)*20,0,1)[...,None]*0; a[...,:3]=a[...,:3]*(1-m)+np.array([5,8,12.])*m
    e=np.clip((1-r)*20,0,1)[...,None]*0; t=np.clip(X/w+.5,0,1); A_,B_,C_=np.array([255,126,150.]),np.array([90,226,190.]),np.array([120,130,255.]); c=np.where(t[...,None]<.5,A_+(B_-A_)*(t[...,None]*2),B_+(C_-B_)*(t[...,None]*2-1)); a[...,:3]=a[...,:3]*(1-e)+c*e; q=Image.fromarray(a.clip(0,255).astype('uint8')).crop(BB)
    bw,bh=q.size; q=q.crop((0,0,bw,bh)); N=k*16; bg=icon('t',light).resize((N,N)) if 0 else None
    s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y
    if light: c2=haze(np.clip(x/N,0,1),np.full(x.shape,.16)); s.im=c2*.78
    else: s.im=np.ones((N,N,3))*np.array([20,84,64.])
    s.pil(); w2=int(N*.93*q.width/q.height); q=q.resize((w2,round(q.height*w2/q.width)),Image.LANCZOS); o=outlined(q,int(N*.018)); s.p.alpha_composite(o,(int((N-o.width)/2),max(0,int((N-o.height)/2)))); im=s.p.convert('RGB'); m=Image.new('L',(N,N),0); ImageDraw.Draw(m).rounded_rectangle((0,0,N,N),N*.18,fill=255); L=im.convert('RGBA'); L.putalpha(m); return L.resize((k,k),Image.LANCZOS)
