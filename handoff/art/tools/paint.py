# paint.py : paint trails for the paint variant. Pictures are white with soft grey bristles, so the game can tint them (multiply) by side.
import os,math,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
from glass import ss
O='/mnt/project-files/ludo-prism-chess/paint/'; os.makedirs(O,exist_ok=True)
def noise(h,w,sy,sx,seed): r=np.random.default_rng(seed).standard_normal((h,w)); n=nd.gaussian_filter(r,(sy,sx),mode='wrap'); return n/n.std()
def save(n,g,a): i=Image.fromarray((np.dstack([g,g,g,a]).clip(0,1)*255).round().astype('uint8')); i.save(O+n+'.png',optimize=True); return i
def streak():
    H,U=256,256; W=3*U; y,x=np.mgrid[0:H,0:W].astype(float)
    row=noise(H,4,2.2,1,3)[:,0]; row2=noise(H,4,7,1,8)[:,0]; bris=np.repeat(row[:,None],W,1); wide=np.repeat(row2[:,None],W,1)
    yc=(y-H/2)/(H*.40); body=1-ss(.86,1.0,np.abs(yc)+.05*wide*.6)
    # ragged ends, straight middle so the middle can stretch to any length
    e0=70+22*np.repeat(noise(H,4,3,1,21)[:,0][:,None],W,1)-26*(1-yc**2).clip(0); e1=W-64-34*np.repeat(noise(H,4,2.4,1,33)[:,0][:,None],W,1)+30*(1-yc**2).clip(0)
    a=body*ss(e0-3,e0+5,x)*(1-ss(e1-6,e1+3,x)); dry=ss(1.15,1.5,bris)*.75; tail=ss(2.1*U,3*U,x); a=a*(1-dry*(.35+.65*tail))*(1-tail*ss(.2,.9,bris)*.8)
    head=np.hypot((x-96)/56,(y-H/2)/88); a=np.maximum(a,(1-ss(.94,1.02,head+.04*noise(H,W,9,9,5)))*1.)
    g=.90+.045*bris-.05*ss(.55,.95,np.abs(yc))+.07*np.exp(-((yc+.42)/.10)**2); a*=.90
    save('trail_brush-streak_full',g,a); save('trail_brush-streak_start',g[:,:U],a[:,:U]); save('trail_brush-streak_middle',np.repeat(g[:,U+U//2:U+U//2+1],U,1),np.repeat(a[:,U+U//2:U+U//2+1],U,1)); save('trail_brush-streak_end',g[:,2*U:],a[:,2*U:]); return g,a
def blob(S,seed,lobes,base,drops,sx=1.,sy=1.):
    y,x=np.mgrid[0:S,0:S].astype(float); rng=np.random.default_rng(seed); X,Y=(x-S/2)/sx,(y-S/2)/sy; th=np.arctan2(Y,X); r=np.hypot(X,Y); f=np.zeros((S,S))
    f+=np.exp(-(r/(base*S))**2*1.0)*1.5
    for i in range(lobes):
        a=2*math.pi*(i+rng.uniform(-.25,.25))/lobes; q=S*rng.uniform(.17,.33); s=S*rng.uniform(.035,.066)
        for t in np.linspace(.35,1,7): f+=np.exp(-(((x-S/2-math.cos(a)*q*t*sx)**2+(y-S/2-math.sin(a)*q*t*sy)**2)/(2*(s*(1.15-.35*t))**2)))*.62
    for i in range(drops):
        a=rng.uniform(0,2*math.pi); q=S*rng.uniform(.36,.44); s=S*rng.uniform(.010,.022); f+=np.exp(-(((x-S/2-math.cos(a)*q)**2+(y-S/2-math.sin(a)*q)**2)/(2*s*s)))*1.2
    return f
def shade(f,t=.5):
    a=ss(t-.03,t+.03,f); d=nd.distance_transform_edt(a>.5); H=np.sqrt(1-(1-np.clip(d/14,0,1))**2)*14; H=nd.gaussian_filter(H,2.5); gy,gx=np.gradient(H); n=1/np.sqrt(1+gx*gx+gy*gy); l=(gx*.6+gy*.7)*n; g=.90+.13*l-.0; sp=np.clip(l*1.0+n*.35,0,1)**9; return np.clip(g+sp*.35,0,1),a*.92
def anim(n,f,note):
    S=f.shape[0]; fr=[]
    nz=noise(S,S,7,7,4)*.5+.5
    for t in (3.2,1.6,.82,.46,.5): g,a=shade(f,t); fr.append((g,a))
    for u in (.15,.35,.55,.78): g,a=shade(f,.5); fr.append((g,a*(1-ss(u-.12,u+.12,1-nz*.6-.2))*(1-u*.55)))
    fr.append((g,a*0)); cols=5; s=256; im=Image.new('RGBA',(cols*s,2*s))
    for i,(g,a) in enumerate(fr): q=Image.fromarray((np.dstack([g,g,g,a]).clip(0,1)*255).round().astype('uint8')).resize((s,s),Image.LANCZOS); im.paste(q,((i%cols)*s,(i//cols)*s))
    im.save(O+n+'_sheet.png',optimize=True); J=O+'paint.json'; d=json.load(open(J)) if os.path.exists(J) else {}; d[n]=dict(file=n+'_sheet.png',frame_width=s,frame_height=s,frames=10,columns=5,rows=2,fps=16,loop=False,note=note); json.dump(d,open(J,'w'),indent=1)
if __name__=='__main__':
    streak(); b=blob(512,7,11,.17,12); g,a=shade(b); save('trail_blot-splat',g,a); anim('trail_blot-splat',b,'Frames 1 to 5 splat in, hold on 5, frames 6 to 10 fade out. Same size as one square, up to 1.2.')
    p=blob(512,19,7,.24,5,1.12,.86); g,a=shade(p); save('trail_bucket-spill',g,a); anim('trail_bucket-spill',p,'Frames 1 to 5 pour out, hold on 5, frames 6 to 10 fade out. About 1.4 squares wide.')
