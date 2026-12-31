# hand.py : redraws the wizard's free hand, palm up. Works in the zoomed crop units: src = 400+X/3.636, 260+Y/3.636
import sys,math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline
R='/mnt/project-files/ludo-prism-chess/raw/'; G=(0,60,42,255); IV=(255,246,226,255); SH=(214,210,180,255); GO=(201,160,72,255)
ARM='short' in sys.argv; HAND=(497.,441.)
q=Image.open(R+'hero_wizard_b.webp').convert('RGBA'); W,H=q.size; z=3.636; S=4; w,h=W*S,H*S; f=S/z
P=lambda p:[((400+a/z)*S,(260+b/z)*S) for a,b in p]
o=q.resize((w,h),Image.LANCZOS)
def smooth(p,n=200,closed=True):
    p=np.array(p,float); p=np.vstack([p,p[:1]]) if closed else p; t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; c=CubicSpline(t,p,bc_type='periodic' if closed else 'natural'); return c(np.linspace(0,t[-1],n))
def blob(p,closed=True): m=Image.new('L',(w,h),0); ImageDraw.Draw(m).polygon([tuple(a) for a in P(smooth(p))],fill=255); return np.asarray(m)>128
def stroke(p,wd):
    m=Image.new('L',(w,h),0); d=ImageDraw.Draw(m); c=smooth(p,160,False); r=np.interp(np.linspace(0,1,160),np.linspace(0,1,len(wd)),wd)/2*f
    for (x,y),k in zip(P(c),r): d.ellipse((x-k,y-k,x+k,y+k),fill=255)
    return np.asarray(m)>128
def lay(m,c): 
    global o
    a=Image.fromarray((m*255).astype('uint8')); L=Image.new('RGBA',(w,h),c); L.putalpha(a); o.alpha_composite(L)
def poly(p): m=Image.new('L',(w,h),0); ImageDraw.Draw(m).polygon(P(p),fill=255); return np.asarray(m)>128
grow=lambda m,r: nd.distance_transform_edt(~m)<=r*f
# 1 take the old hand away
a=np.asarray(o).copy(); a[poly([(592,540),(720,560),(720,800),(560,800),(566,745),(588,690),(600,620)])]=0; o=Image.fromarray(a)
lay(poly([(452,548),(505,528),(545,534),(572,560),(592,600),(594,650),(584,705),(566,760),(548,800),(520,790),(440,760)]),G)
lay(poly([(556,640),(566,650),(560,700),(540,765),(505,835),(470,885),(428,930),(436,900),(480,830),(520,750),(540,695)]),GO)
# 1b bend the arm: bring the cuff in and down toward the body, shoulder, robe and base stay put
from scipy.interpolate import RBFInterpolator
C=[(430,300,0,0),(430,350,0,0),(430,400,0,0),(430,450,0,0),(435,500,0,0),(440,560,0,0),(450,640,0,0),(400,400,0,0),(380,300,0,0),(380,560,0,0),(455,300,0,0),(470,305,0,0),(500,280,0,0),(505,645,0,0),(530,600,0,0),(560,640,0,0),(528,555,0,0),(620,560,0,0),(512,515,-2,0),
(480,325,-4,4),(500,350,-13,12),(530,372,-27,20),(548,395,-38,26),(560,420,-40,24),(515,395,-26,21),(490,395,-16,14),(462,400,-4,5),(505,450,-20,9),(550,460,-36,8),(533,490,-17,3),(472,450,-5,3),(482,500,-2,0),(600,420,-40,24)]
C=np.array(C,float); C=C if ARM else C*0+C*[1,1,0,0]
gx,gy=np.meshgrid(np.arange(0,W+8,8.),np.arange(0,H+8,8.)); dst=C[:,:2]+C[:,2:]; fld=RBFInterpolator(dst,-C[:,2:],kernel='thin_plate_spline',smoothing=.2)(np.stack([gx.ravel(),gy.ravel()],1)).reshape(gx.shape+(2,))
if ARM:
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); u=[nd.map_coordinates(fld[...,i],[yy/S/8,xx/S/8],order=1)*S for i in(0,1)]; far=(xx<405*S)|(yy<285*S)|(yy>648*S); u=[np.where(far,0,q_) for q_ in u]
    b=np.asarray(o).astype(np.float32); pm=b[...,:3]*b[...,3:]/255.; al=nd.map_coordinates(b[...,3],[yy+u[1],xx+u[0]],order=1); cc=np.stack([nd.map_coordinates(pm[...,i],[yy+u[1],xx+u[0]],order=1) for i in range(3)],2); cc=np.where(al[...,None]>1,cc*255./np.maximum(al[...,None],1),0); o=Image.fromarray(np.dstack([cc,al]).clip(0,255).astype('uint8'))
    HS,HR,H0,H1=.80,math.radians(-9),(446.,648.),HAND
    def tr(p): p=(np.array(p,float)-H0)*HS; ca,sa=math.cos(HR),math.sin(HR); return np.stack([p[:,0]*ca-p[:,1]*sa+(H1[0]-400)*z,p[:,0]*sa+p[:,1]*ca+(H1[1]-260)*z],1)
    P0=P; P=lambda p:P0(tr(p)); f=f*HS
# 2 the new hand: thumb behind, four fingers curling up, little finger nearest
thumb=stroke([(520,640),(548,600),(566,560),(572,522)],[46,42,36,27])
F=[stroke([(600,640),(668,618),(712,574),(722,520)],[38,37,33,25]),stroke([(610,655),(692,640),(744,594),(756,534)],[39,38,34,25]),stroke([(606,676),(694,668),(752,624),(768,566)],[39,38,34,25]),stroke([(590,698),(672,696),(728,660),(750,610)],[38,36,32,23])]
palm=blob([(436,612),(470,606),(520,622),(575,640),(622,648),(640,672),(622,706),(580,722),(520,720),(468,704),(432,690)])
allm=thumb|palm
for m in F: allm|=m
lay(grow(allm,24),G)
lay(thumb,IV)
for m in F: lay(grow(m,8.5),G); lay(m,IV)
lay(palm,IV)
# join the fingers to the palm: short lines between them only from the knuckles out
for p in([(618,660),(646,656),(668,650)],[(626,680),(654,680),(676,676)]): lay(stroke(p,[2,7,9]),G)
lay(stroke([(500,632),(548,650),(600,656)],[2,8,3]),G)               # fold across the palm
sh=palm|F[3]; lay(sh&~(nd.shift(sh.astype(float),(-13*f,-3*f),order=0)>.5),SH)      # soft shade under the hand
# sleeve edge over the wrist
lay(stroke([(446,566),(430,610),(424,660),(428,712)],[12,14,14,12]),G)
# 3 fingertips catch a nail line
o=o.resize((W,H),Image.LANCZOS); o.save(R+('hero_wizard_palm2.webp' if ARM else 'hero_wizard_palm.webp'),lossless=True)
c=o.crop((400,260,650,560)); c=c.resize((1000,1200),Image.LANCZOS); t=Image.new('RGB',(1600,1200),(200,204,214)); t.paste(c,(0,0),c); s=o.copy(); s.thumbnail((900,900)); s=s.crop((100,0,700,900)); t.paste(s,(1000,0),s); t.save('t.png')
