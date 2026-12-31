# dkeye2.py : a real reptile eye, small: dark slit, iris with one quiet run of frosted colour, shadow from the brow, a pinpoint of light. plain=1 gives the stone version
import sys; from v4 import *
def eye_piece2(pid='DN2',plain=0,F_=1.):
    q=Image.open('/home/user/pc/statue_hi/'+pid+'_white.png').convert('RGBA'); a=np.asarray(q).astype(float).copy(); H,W=a.shape[:2]
    g=Image.open('/mnt/project-files/ludo-prism-chess/raw/'+pid+'.png').convert('RGBA'); ga=np.asarray(g).astype(int); al=ga[...,3]>90; ys,xs=np.nonzero(al); gb=(xs.min(),ys.min(),xs.max(),ys.max())
    gold=(abs(ga[...,:3]-np.array([201,160,72])).sum(2)<14)&al; lb,n=nd.label(gold); X0,Y0=EYE_AT; 
    m0=lb==lb[Y0,X0]; ab=q.getchannel('A').point(lambda v:255*(v>90)).getbbox(); kx=(ab[2]-ab[0])/(gb[2]-gb[0]); ky=(ab[3]-ab[1])/(gb[3]-gb[1])
    yy,xx=np.mgrid[0:H,0:W].astype(float); gx=(xx-ab[0])/kx+gb[0]; gy=(yy-ab[1])/ky+gb[1]; m=nd.map_coordinates(nd.gaussian_filter(m0.astype(float),2.5),[gy,gx],order=1); m=ss(.38,.62,m); d=nd.distance_transform_edt(m>.5)
    ys,xs=np.nonzero(m>.5); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); w=x1-x0; h=y1-y0; cx,cy=x0+w*.55,y0+h*.56; an=math.radians(-30); u=((xx-cx)*math.cos(an)+(yy-cy)*math.sin(an))/w; v=(-(xx-cx)*math.sin(an)+(yy-cy)*math.cos(an))/w
    l=a[...,:3].mean(2,keepdims=True)/255; a[...,:3]*=1+.14*np.clip((l-.4)/.4,0,1); r=np.hypot(u,v*1.15)
    if plain: c=np.ones((H,W,3))*np.array([176,186,194.])
    else: c=haze(np.clip(.5+u*.95,0,1),np.full((H,W),.10)).astype(float)
    ray=1+.10*np.sin(np.arctan2(v,u)*17)*np.clip(r*4,0,1); c=c*ray[...,None]*(.62+.55*np.clip(.5+v*1.6,0,1))[...,None]*(1-.45*np.exp(-(d/(w*.055))**2))[...,None]
    s=np.abs(u)-w*0-.052*np.clip(1-(v/.34)**2,0,1); sl=1-ss(-.012,.012,s); c=c*(1-sl[...,None])+np.array([7,10,14.])*sl[...,None]
    hl=np.exp(-(((u+.15)/.045)**2+((v+.03)/.030)**2)); c=c+(255-c)*(hl*.95)[...,None]
    sk=np.array([10,14,18.]); a[...,:3]=a[...,:3]*(1-m[...,None])+c.clip(0,255)*m[...,None]
    gap=(nd.distance_transform_edt(m<.5)<w*.17)&(a[...,:3].mean(2)>70)&(m<.98)&(yy<y1-h*.12)&(yy<cy+(xx-cx)*-.6+w*.05); g_=nd.gaussian_filter(gap.astype(float),1.2)*(1-m); g_=np.clip(g_*1.8,0,1)[...,None]; a[...,:3]=a[...,:3]*(1-g_)+sk*g_   # gapfix: no white strip between brow and iris
    sh=nd.gaussian_filter((m>.5).astype(float),w*.16)*1.3; a[...,:3]*=(1-.30*np.clip(sh,0,1)*(1-m))[...,None]
    return Image.fromarray(a.clip(0,255).astype('uint8')),(x0,y0,x1,y1)
import json; EYE_AT=tuple(json.load(open('/home/user/pc/eye_at.json')))
if __name__=='__main__':
    o=Image.new('RGB',(1900,1000),(28,52,52))
    for i,p in enumerate((0,1)):
        q,b=eye_piece2(plain=p); q.save(f'dn2_{"plain" if p else "eye"}.png'); z=q.copy(); z.thumbnail((620,820)); 
        if i==0: o.paste(z,(0,0),z)
        x0,y0,x1,y1=b; w=x1-x0; c=q.crop((x0-w,y0-w,x1+w,y1+w)); c=c.resize((620,round(620*c.height/c.width)),Image.LANCZOS); o.paste(c,(630+i*640,0),c)
    q=Image.open('dn2_eye.png')
    for j,s in enumerate((180,96,60)): z=q.copy(); z.thumbnail((s,s)); o.paste(z,(640+j*200,700),z)
    o.save('t.png'); print(q.size,b)
