# results5.py : win, loss, draw, pause and opening pictures in the dark look. Marble pieces, black outline, hazy light with no visible source. Room is left above and below for words and buttons.
import sys,math; from v5 import *
def mp(p,c,h,rot=0):
    q=Image.open(f'/home/user/pc/statue_hi/{p}_{c}.png').convert('RGBA'); q=q.crop(q.getchannel('A').point(lambda v:255*(v>90)).getbbox()); a=np.asarray(q).astype(float).copy(); l=a[...,:3].mean(2,keepdims=True)/255
    a[...,:3]=a[...,:3]*(1+.12*np.clip((l-.4)/.4,0,1)) if c=='white' else np.where(l<.55,a[...,:3]*1.25+6,a[...,:3]); q=Image.fromarray(a.clip(0,255).astype('uint8')); k=h/q.height; q=q.resize((round(q.width*k),round(h)),Image.LANCZOS)
    m=max(4,round(h*.013)); o=Image.new('RGBA',(q.width+6*m,q.height+6*m),(0,0,0,0)); o.paste(q,(3*m,3*m)); A=np.asarray(o.getchannel('A'))/255.; z=np.clip(m+.5-nd.distance_transform_edt(A<.5),0,1); e=Image.fromarray(np.dstack([np.ones(A.shape+(3,))*np.array([6,9,13]),np.maximum(z,A)*255]).astype('uint8'))
    if c=='black': z2=np.clip(m*.45+.5-nd.distance_transform_edt(A<.5),0,1); e.alpha_composite(Image.fromarray(np.dstack([np.ones(A.shape+(3,))*np.array([206,214,226]),z2*255]).astype('uint8')))
    e.alpha_composite(o); return (e.rotate(rot,Image.BICUBIC,expand=True) if rot else e),3*m
def put_(s,q,m,x,y,ang=0,dim=0.,refl=.20):
    W,H=s.p.size; L=round(x-q.width/2); T=round(y-q.height+m); lay=Image.new('RGBA',(W,H),(0,0,0,0)); lay.paste(q,(L,T)); A=np.asarray(lay.getchannel('A')); halo=np.exp(-(nd.distance_transform_edt(A<100)/(W*.014))**2)*.36; s.p.alpha_composite(Image.fromarray(np.dstack([np.full((H,W,3),(8,14,16)),halo*255]).astype('uint8')))
    sh=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(sh).ellipse((x-q.width*.42,y-q.height*.035,x+q.width*.42,y+q.height*.035),fill=(3,9,12,150)); s.p.alpha_composite(sh.filter(ImageFilter.GaussianBlur(max(3,q.height*.014))))
    f=q.transpose(Image.FLIP_TOP_BOTTOM); a=np.asarray(f).astype(float).copy(); a[...,3]*=refl*np.clip(1-np.arange(f.height)/(f.height*.42),0,1)[:,None]; r=Image.new('RGBA',(W,H),(0,0,0,0)); r.paste(Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(2)),(L,round(y-m))); s.p.alpha_composite(r)
    if dim: z=np.asarray(lay).astype(float).copy(); z[...,:3]*=1-dim; lay=Image.fromarray(z.astype('uint8'))
    s.p.alpha_composite(lay)
def laurel(s,cx,cy,r,tone=1.):
    W,H=s.p.size; K=3; n=int(r*3.0); l=Image.new('RGBA',(n*K,n*K),(0,0,0,0)); d=ImageDraw.Draw(l); M=n*K/2; R_=r*K
    def leaf(x,y,a,L,w):
        u=np.linspace(0,np.pi,24); X=np.r_[-np.cos(u)*L/2,np.cos(u)*L/2]; Y=np.r_[np.sin(u)**1.4*w/2,-np.sin(u)**1.4*w/2]; c,s_=math.cos(a),math.sin(a); P=[(x+p*c-q*s_,y+p*s_+q*c) for p,q in zip(X,Y)]; Q=[(x+p*c*1.18-q*s_*1.5,y+p*s_*1.18+q*c*1.5) for p,q in zip(X,Y)]
        d.polygon(Q,fill=(7,10,14,255)); return P,(x-L/2*c,y-L/2*s_),(x+L/2*c,y+L/2*s_),P[24:]
    todo=[]
    for sd in(-1,1):
        for i in range(11):
            t=i/10; an=math.pi/2+sd*(.20+t*2.15); x,y=M+R_*math.cos(an),M+R_*math.sin(an); tang=an+sd*math.pi/2; Lf=R_*(.30-.09*t); 
            for o in(-1,1): todo.append(leaf(x+o*math.cos(an)*R_*.075,y+o*math.sin(an)*R_*.075,tang-o*sd*.42,Lf,Lf*.36))
    for P,a,b,h in todo:
        yy=np.mean([p[1] for p in P])/(n*K); v=int((236-70*yy)*tone); d.polygon(P,fill=(v,v+4,v+10,255)); d.polygon(h,fill=(int(v*.72),int(v*.74),int(v*.79),255)); d.line([a,b],fill=(70,80,92,255),width=K)
    l=l.resize((n,n),Image.LANCZOS); s.p.alpha_composite(l,(int(cx-n/2),int(cy-n/2)))
def scene5(W,H,tall,name,light,draw,back=(),warm=0):
    s=stage(W,H,tall,beam=0); x,y=s.x,s.y; hor,near=s.hor,s.near; th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-s.cx)/s.farw)<=1); s.pil()
    for p,c,X,Y,z in back: q,m=mp(p,c,z); put_(s,q,m,X*W,Y*H,dim=.38,refl=.12)
    im=np.asarray(s.p.convert('RGB')).astype(float)
    if light:
        sy=-H*.10; c,q,a=fan(x,y,W,H,W/2,sy,W*(.10 if tall else .06),near,W*(.62 if tall else .44)); a=a*light*ss(-.05,.38,(y/H))*1.35; a=np.clip(a,0,.9); lum=im.mean(2)/255; air=y<hor; al=a*np.where(air,.62,.60); g=np.where(air,1.,.62+1.0*lum); im=im*(1-al[...,None]*.66)+c*(al*g)[...,None]*1.10; gl=nd.gaussian_filter(np.where(air,a,a*.5),W*.035)*.15; im=im+c*gl[...,None]
    s.im=im; f=ed[...,None]*1.; ce=haze((x-s.cx)/(W*.98)+.5,np.full(x.shape,.3)); s.im=s.im*(1-f)+(np.array([60,74,82.])*.80+ce*.22*max(light,.3))*f; s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80); s.add(np.array([170,186,196.]),(np.abs(y-near)<1.6)*(np.abs((x-s.cx)/s.farw)<=1)*.7); s.pil(); draw(s,W,H)
    print(save(s,name))
def win(s,W,H):
    t=H>W; h=.30*H if t else .50*H; y=.735*H if t else .83*H; laurel(s,W/2,y-h*.56,h*.62); q,m=mp('K','white',h); put_(s,q,m,W/2,y)
    r=np.random.default_rng(4); z=np.zeros((H,W)); yy,xx=np.mgrid[0:H,0:W]
    for i in range(70): a,b=r.uniform(.04,.96)*W,r.uniform(.03,.60)*H; k=r.uniform(1.0,3.2)*(1 if t else .9); b0,b1,a0,a1=int(max(0,b-14)),int(b+14),int(max(0,a-14)),int(a+14); z[b0:b1,a0:a1]=np.maximum(z[b0:b1,a0:a1],np.exp(-((xx[b0:b1,a0:a1]-a)**2+(yy[b0:b1,a0:a1]-b)**2)/k**2)*r.uniform(.3,.95))
    im=np.asarray(s.p.convert('RGB')).astype(float); im=im+(np.array([250,250,255.])-im)*z[...,None]*.8; s.p=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA')
def loss(s,W,H):
    t=H>W; h=.25*H if t else .42*H; y=.745*H if t else .84*H; q,m=mp('K','white',h,rot=89); put_(s,q,int(m*1.0),W*.50,y,dim=.06)
def draw_(s,W,H):
    t=H>W; h=.235*H if t else .46*H; y=.735*H if t else .83*H; dx=.215*W if t else .10*W
    for p,c,d in(('K','black',1),('K','white',-1)): q,m=mp(p,c,h); put_(s,q,m,W/2+d*dx,y)
def pause(s,W,H):
    t=H>W; h=.245*H if t else .46*H; y=.735*H if t else .83*H; q,m=mp('N','white',h); put_(s,q,m,W/2,y,dim=.12)
def both(n,l,f,bt=(),bw=()): scene5(1080,2160,1,f'dark_{n}_tall',l,f,bt); scene5(1920,1080,0,f'dark_{n}_wide',l,f,bw)
if __name__=='__main__':
    w=sys.argv[1:] or ['win','loss','draw','pause']
    if 'win' in w: both('win',.85,win,[('R','white',.13,.640,215),('B','white',.87,.640,235)],[('R','white',.20,.70,215),('N','white',.29,.68,215),('B','white',.71,.68,235),('Q','white',.80,.70,240)])
    if 'loss' in w: both('loss',.30,loss,[('N','black',.86,.640,235),('P','black',.13,.640,170)],[('N','black',.77,.69,235),('P','black',.22,.69,170),('Q','black',.85,.70,240)])
    if 'draw' in w: both('draw',.62,draw_)
    if 'pause' in w: both('pause',.34,pause,[('P','white',.15,.640,165),('P','black',.85,.640,165)],[('P','white',.27,.69,165),('P','black',.73,.69,165)])
