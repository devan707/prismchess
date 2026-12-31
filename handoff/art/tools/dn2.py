# dn2.py : dragon knight, second drawing. Short neck and a low chess base (all of it fits an app icon), small slanted reptile eye deep under the brow. The dragon itself stays as it was.
import numpy as np; from PIL import Image,ImageDraw; from scipy.interpolate import splprep,splev; from scipy import ndimage as nd
R='/mnt/project-files/ludo-prism-chess/raw/'; K=4; q=Image.open(R+'DN_a.webp').convert('RGBA'); q=q.resize((q.width*K,q.height*K),Image.LANCZOS); d=ImageDraw.Draw(q); G=(0,60,42,255); IV=(255,246,226,255); GO=(201,160,72,255)
def cv(p,n=80): t,_=splprep(np.array(p,float).T,s=0,k=min(3,len(p)-1)); return [tuple(z) for z in np.array(splev(np.linspace(0,1,n),t)).T]
S=lambda p:[(x*K,y*K) for x,y in p]
def stroke(p,ws):
    c=cv(p,260); u0=np.linspace(0,1,len(ws))
    for i,(x,y) in enumerate(c): r=np.interp(i/259,u0,ws)/2*K; d.ellipse((x*K-r,y*K-r,x*K+r,y*K+r),fill=G)
# clean skin
d.polygon(S(cv([(294,262),(293,238),(306,212),(334,197),(372,190),(394,192),(396,226),(376,252),(346,264),(318,266),(294,262)])),fill=IV)
# brow: a hard straight bony wedge that cuts across the top of the eye and ends in a point
brow=[(298,256),(301,240),(311,225),(329,211),(350,200),(374,190),(402,180)]; low=[(402,180),(388,194),(364,209),(342,222),(322,234),(309,246),(298,256)]
d.polygon(S(cv(brow)+cv(low)),fill=G)
# the eye: round below, cut off straight by the ridge
d.polygon(S(cv([(313,242),(320,248),(332,250),(346,245),(357,234),(363,219),(364,207)])+[(341,218),(320,232)]),fill=G)
d.polygon(S(cv([(321,238),(327,243),(336,243),(346,238),(353,230),(357,220),(358,213)])+cv([(358,213),(340,223),(321,238)])),fill=GO)
stroke([(372,214),(371,229),(362,243),(346,254),(331,257)],[1.,3.2,3.4,2.8,1.])   # fold under the eye
# small slivers where the jaw meets the neck
a=np.asarray(q); A=a[...,3]>80; ys,xs=np.nonzero(A); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); s=(y1-y0)/(2080-140); m=lambda X,Y:((x0+(X-70)*s)/K,(y0+(Y-70)*s)/K)
stroke([m(858,756),m(850,795),m(832,832),m(790,866)],[9,10,8]); stroke([m(842,770),m(828,812),m(800,848)],[7,9,7])
q.save(R+'DN2_full.png')
# shorten: rows between the jaw and the collar, and the bulb of the base, are taken in smoothly
a=np.asarray(q).astype(np.float32); H=a.shape[0]; y=np.arange(H)/K
import sys
rate=np.ones(H); f=lambda lo,hi,v,e=26:(1-v)*np.clip((y-lo)/e,0,1)*np.clip((hi-y)/e,0,1)
rate-=f(372,528,NK:=float(sys.argv[1]) if len(sys.argv)>1 else .34); rate-=f(562,676,.40)
Y=np.concatenate([[0],np.cumsum(rate)])[:-1]; N=int(Y[-1]); src=np.interp(np.arange(N),Y,np.arange(H)); w=np.empty((N,)+a.shape[1:],np.float32); pm=a.copy(); pm[...,:3]*=a[...,3:]/255
i=np.floor(src).astype(int).clip(0,H-2); t=(src-i)[:,None,None]
# average over the rows that fall together, so lines stay clean
cs=np.concatenate([np.zeros((1,)+pm.shape[1:],np.float64),np.cumsum(pm,0,dtype=np.float64)]); e=np.interp(np.arange(N+1)-.5,np.r_[Y-.0,Y[-1]+1],np.arange(H+1)).clip(0,H); lo,hi=e[:-1],e[1:]
def at(v): j=np.floor(v).astype(int).clip(0,H-1); return cs[j]+(cs[j+1]-cs[j])*(v-j)[:,None,None]
w=(at(hi)-at(lo))/np.maximum(hi-lo,1e-6)[:,None,None]; al=w[...,3:]; w[...,:3]=np.where(al>1,w[...,:3]*255/np.maximum(al,1),0); o=Image.fromarray(w.clip(0,255).astype('uint8')); b=o.getchannel('A').getbbox(); o=o.crop((b[0]-40,b[1]-40,b[2]+40,b[3]+40)); o.save(R+'DN2.png'); print(o.size)
z=Image.new('RGB',(1900,1000),(200,204,214)); p=o.copy(); p.thumbnail((950,1000)); z.paste(p,(0,0),p); c=q.crop((280*K,170*K,420*K,275*K)).resize((930,698),Image.LANCZOS); z.paste(c,(960,0),c); z.save('/home/user/pc/t.png')
