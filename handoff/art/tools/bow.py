# bow.py : the Archer, redrawn by hand to read at 39 px. A thick recurve bow, drawn, with one big arrow. Same three source colours as the other drawings.
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.interpolate import CubicSpline
S=2048; IV,GR,GO=(255,246,226,255),(0,60,42,255),(201,160,72,255); f=S/100
def lay(): return Image.new('L',(S,S),0)
def stroke(m,p,w,n=300):
    p=np.array(p,float); w=np.broadcast_to(np.array(w,float),(len(p),)); t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; u=np.linspace(0,t[-1],n); q=CubicSpline(t,p)(u) if len(p)>2 else np.stack([np.interp(u,t,p[:,i]) for i in(0,1)],1); ww=np.interp(u,t,w); d=ImageDraw.Draw(m)
    for (x,y),r in zip(q,ww/2): d.ellipse(((x-r)*f,(y-r)*f,(x+r)*f,(y+r)*f),fill=255)
def poly(m,p): ImageDraw.Draw(m).polygon([(x*f,y*f) for x,y in p],fill=255)
o=Image.new('RGBA',(S,S),(0,0,0,0))
def add(m,col,ol=3.1):
    r=int(ol*f); g=m.filter(ImageFilter.GaussianBlur(1))
    from scipy import ndimage as nd
    dist=nd.distance_transform_edt(np.asarray(m)<128); a=np.clip(r+.5-dist,0,1); b=Image.new('RGBA',(S,S),GR); b.putalpha(Image.fromarray((a*255).astype('uint8'))); o.alpha_composite(b); c=Image.new('RGBA',(S,S),col); c.putalpha(g); o.alpha_composite(c)
cy=39
b=lay(); poly(b,[(37,72),(63,72),(66,80),(34,80)]); add(b,IV); b=lay(); poly(b,[(28,82),(72,82),(74,87),(74,96),(26,96),(26,87)]); add(b,IV)          # base
m=lay(); stroke(m,[(50,8),(26,cy),(50,70)][:2],2.3); stroke(m,[(26,cy),(50,70)],2.3); add(m,IV,2.2)                                       # string, pulled back
m=lay(); stroke(m,[(43,5.5),(49,8.5),(57,15),(68,24),(73,cy),(68,54),(57,63),(49,69.5),(43,72.5)],[4.5,6,8.5,10.5,10,10.5,8.5,6,4.5]); add(m,IV)   # bow
m=lay(); stroke(m,[(73.2,cy-6.5),(73.8,cy),(73.2,cy+6.5)],[11.5,12,11.5]); add(m,GO,1.6)                                                        # grip
m=lay(); stroke(m,[(12,cy),(84,cy)],5.2); add(m,IV)                                                                                          # arrow
m=lay(); poly(m,[(82,cy-10.5),(99,cy),(82,cy+10.5),(85.5,cy)]); add(m,GO)
m=lay(); poly(m,[(4,cy-9.5),(17,cy-9.5),(24,cy),(17,cy+9.5),(4,cy+9.5),(10.5,cy)]); add(m,GO)
o.resize((768,768),Image.LANCZOS).save('/mnt/project-files/ludo-prism-chess/raw/A3_hand.png')
