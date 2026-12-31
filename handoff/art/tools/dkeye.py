# dkeye.py : the marble dragon knight with a cut prism for an eye (the only colour on it)
import sys; from v4 import *
from PIL import ImageFont
def eye_piece(glint=0,beam=0,pid='DK',at=(600,640,1598)):
    q=Image.open('/home/user/pc/statue_hi/'+pid+'_white.png').convert('RGBA'); a=np.asarray(q).astype(float).copy(); H,W=a.shape[:2]; lum=a[...,:3].mean(2)/255
    lb,n=nd.label((lum>.30)&(a[...,3]>200)); k=W/at[2]; m=lb==lb[int(at[1]*k),int(at[0]*k)]; m=nd.binary_fill_holes(m); ys,xs=np.nonzero(m); print('eye',xs.min(),xs.max(),ys.min(),ys.max(),m.sum())
    l=a[...,:3].mean(2,keepdims=True)/255; a[...,:3]*=1+.14*np.clip((l-.4)/.4,0,1)
    x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); w=x1-x0; yy,xx=np.mgrid[0:H,0:W].astype(float); u=(xx-x0)/w; v=(yy-(y0+y1)/2)/w
    M=nd.gaussian_filter(m.astype(float),1.0)
    c=haze(np.clip(u*1.02-.01-.18*v,0,1),np.full((H,W),.20)).astype(float)       # frosted pastel, left to right
    # cut facets: a tall kite in the middle (reads as the slit of the eye) and four long sides
    cx,cy=x0+w*.545,(y0+y1)/2+w*.015; K=[(cx+w*.035,cy-w*.26),(cx+w*.105,cy),(cx-w*.045,cy+w*.24),(cx-w*.105,cy-w*.004)]
    P=[(x0-w*.02,y1-w*.10),(x1+w*.02,y0+w*.02)]
    def poly(p): z=Image.new('L',(W*2,H*2),0); ImageDraw.Draw(z).polygon([(X*2,Y*2) for X,Y in p],fill=255); return np.asarray(z.resize((W,H),Image.LANCZOS))/255.
    T=np.ones((H,W)); far=w
    for p,t in(([K[0],K[3],P[0],(x0-far,y0-far),(cx,y0-far)],1.10),([K[3],K[2],(cx,y1+far),(x0-far,y1+far),P[0]],.80),([K[0],K[1],P[1],(x1+far,y0-far),(cx,y0-far)],.93),([K[1],K[2],(cx,y1+far),(x1+far,y1+far),P[1]],.68)): z=poly(p); T=T*(1-z)+t*z
    c=c*T[...,None]; kl=poly([K[0],((K[0][0]+K[2][0])/2,(K[0][1]+K[2][1])/2),K[2],K[3]]); kr=poly([K[0],K[1],K[2],((K[0][0]+K[2][0])/2,(K[0][1]+K[2][1])/2)])
    dark=np.array([20,24,44.]); c=c*(1-kl[...,None])+(dark*1.0+c*.10)*kl[...,None]; c=c*(1-kr[...,None])+(dark*1.7+c*.26)*kr[...,None]
    ln=np.zeros((H,W))
    def seg(p,r,al):
        nonlocal ln; z=Image.new('L',(W*2,H*2),0); ImageDraw.Draw(z).line([(X*2,Y*2) for X,Y in p],fill=255,width=max(1,round(r*2))); ln=np.maximum(ln,np.asarray(z.resize((W,H),Image.LANCZOS))/255.*al)
    seg([K[3],P[0]],w*.013,.75); seg([K[1],P[1]],w*.013,.60); seg([K[0],K[3],K[2]],w*.014,.95); seg([K[0],K[1],K[2]],w*.012,.75)
    c=c+(255-c)*ln[...,None]
    d=nd.distance_transform_edt(m); c=c+(255-c)*(np.exp(-(d/(w*.022))**2)*.55*np.clip(.6-1.6*v,0,1))[...,None]    # light rim, stronger on top
    hl=np.exp(-(((xx-(x0+w*.33))/(w*.055))**2+((yy-(cy-w*.05))/(w*.032))**2)); c=c+(255-c)*(hl*.8)[...,None]
    c=c*1.10; a[...,:3]=a[...,:3]*(1-M[...,None])+c.clip(0,255)*M[...,None]
    # a little of the eye's light on the socket and brow
    g=nd.gaussian_filter(m.astype(float),w*.07)*1.5; col=haze(np.clip(u,0,1),np.full((H,W),.12)).astype(float); a[...,:3]+=(col*(g*.42*(1-M))[...,None])
    if beam:   # a thin veil of frosted light from the eye along the snout, behind nothing, over the marble
        ang=np.arctan2(yy-cy,-(xx-x0)); r=np.hypot(xx-x0,yy-cy)/w; b=np.exp(-((ang-.42)/.20)**2)*ss(.02,.25,r)*(1-ss(.5,1.75,r))*(xx<x0+w*.1); bc=haze(np.clip((ang-.42)/.9+.5,0,1),np.full((H,W),.10)).astype(float); t=(b*.62)[...,None]; a[...,:3]=a[...,:3]*(1-t)+(a[...,:3]/255*bc*1.05)*t+0
    q=Image.fromarray(a.clip(0,255).astype('uint8')); return q,(x0,y0,x1,y1)
if __name__=='__main__':
    q,b=eye_piece(pid='DN',at=(1045-790,258,600)); q.save('dn_eye.png'); print(b,q.size)
    o=Image.new('RGB',(1500,1000),(30,36,42)); p=q.copy(); p.thumbnail((700,1000)); o.paste(p,(0,0),p); x0,y0,x1,y1=b; w=x1-x0; p=q.crop((x0-w//2,y0-w//2,x1+w//2,y1+w//2)); p=p.resize((760,round(760*p.height/p.width)),Image.LANCZOS); o.paste(p,(720,0),p); o.save('t.png')
