# ui.py : blank buttons and controls in the game's pastel rainbow look (matches .prism-border in styles.css). No credits.
import numpy as np, os
from PIL import Image
O='/mnt/project-files/ludo-prism-chess/buttons/'; os.makedirs(O,exist_ok=True)
PAL=np.array([(255,150,150),(255,200,130),(250,232,140),(150,228,175),(135,205,250),(165,165,250),(232,155,242),(255,150,190)],float)/255
def rb(t):
    t=np.clip(t,0,.9999)*(len(PAL)-1); i=np.floor(t).astype(int); f=(t-i)[...,None]; f=f*f*(3-2*f); return PAL[i]*(1-f)+PAL[i+1]*f
DK=np.array([.115,.105,.165])
class C:
    def __init__(s,w,h): s.w,s.h=w,h; s.y,s.x=np.mgrid[0:h,0:w]+.5; s.c=np.zeros((h,w,3)); s.a=np.zeros((h,w))
    def sd(s,x0,y0,x1,y1,r):
        cx,cy=(x0+x1)/2,(y0+y1)/2; r=min(r,(x1-x0)/2,(y1-y0)/2); qx=np.abs(s.x-cx)-(x1-x0)/2+r; qy=np.abs(s.y-cy)-(y1-y0)/2+r
        return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
    def put(s,m,col,al=1.):
        m=np.clip(m,0,1)*al; col=np.broadcast_to(col,s.c.shape); na=m+s.a*(1-m); s.c=(col*m[...,None]+s.c*(s.a*(1-m))[...,None])/np.maximum(na,1e-6)[...,None]; s.a=na
    def fill(s,d,col,al=1.): s.put(.5-d,col,al)
    def ring(s,d,w,col,al=1.): s.put(np.minimum(.5-d,.5+d+w),col,al)
    def save(s,n): Image.fromarray((np.dstack([s.c,s.a]).clip(0,1)*255).round().astype('uint8')).save(O+n+'.png')
def box(n,w,h,r,style,state,pad=16,ret=False):
    c=C(w,h); dn=6 if state=='pressed' else 0
    a=(pad,pad+dn,w-pad,h-pad+dn-6); d=c.sd(*a,r); t=(c.x-pad)/(w-2*pad); v=(c.y-a[1])/(a[3]-a[1])
    if state!='pressed': c.put(1-np.clip((c.sd(a[0]+2,a[1]+9,a[2]-2,a[3]+7,r))/9,0,1),DK,.30)   # soft drop
    rain=rb(t)
    if style=='dark': base=DK*(1-.0)+rain*.13+(1-v)[...,None]*.05; bd=.35+.65*rain
    elif style=='light': base=.80+.20*rain; base=base*(1-.05*v[...,None]); bd=.30*np.ones(3)+.62*rain*.75
    else: base=rain*(1-.04*v[...,None])+.02; bd=DK+0*rain
    if state=='pressed': base=base*(.80 if style!='light' else .90)
    if state=='disabled': g=base.mean(2,keepdims=True); base=.75*g+.25*base; bd=.6*bd.mean()+.4*bd if np.ndim(bd)==1 else .7*bd.mean(2,keepdims=True)+.3*bd
    al=.55 if state=='disabled' else 1
    c.fill(d,base,al*(.94 if style!='dark' else .97))
    if state!='pressed': 
        g=c.sd(a[0]+12,a[1]+10,a[2]-12,a[1]+(a[3]-a[1])*.46,max(r-12,4)); c.put(np.clip(.5-g,0,1)*np.clip(1-v*1.9,0,1),1.,.10 if style=='dark' else .50)
    else: c.put(np.clip((d+16)/16,0,1)*(d<0)*np.clip(1-v*1.3,0,1),DK,.35)
    c.ring(d,7,bd,al); 
    if style!='dark': c.ring(d+7,3,np.ones(3),.75*al)
    else: c.ring(d+7,2,np.ones(3),.16*al)
    if ret: return c
    c.save(n)
for st in('normal','pressed','disabled'):
    for s in('dark','light','rainbow'):
        box(f'button_wide_{s}_{st}',512,144,999,s,st); box(f'button_box_{s}_{st}',384,144,26,s,st); box(f'button_round_{s}_{st}',160,160,999,s,st)
# toggle, checkbox, radio, slider, loading bar, panel, tab
for on in(0,1):
    c=box('',256,144,999,'rainbow' if on else 'dark','normal',ret=True); 
    if not on: pass
    cx=256-72 if on else 72; k=c.sd(cx-44,69-44,cx+44,69+44,99); c.put(1-np.clip((k-2)/8,0,1),DK,.30); c.fill(k,np.array([.99,.985,.97])); c.ring(k,5,DK,.85); c.save('toggle_'+('on' if on else 'off'))
    c=box('',144,144,30,'rainbow' if on else 'light','normal',ret=True)
    if on:
        def seg(x0,y0,x1,y1):
            px,py=c.x-x0,c.y-y0; bx,by=x1-x0,y1-y0; h=np.clip((px*bx+py*by)/(bx*bx+by*by),0,1); return np.hypot(px-bx*h,py-by*h)-9
        c.put(.5-np.minimum(seg(44,72,64,92),seg(64,92,101,49)),DK)
    c.save('checkbox_'+('on' if on else 'off'))
    c=box('',144,144,99,'light','normal',ret=True)
    if on: k=c.sd(46,43,98,95,99); c.fill(k,DK)
    c.save('radio_'+('on' if on else 'off'))
def bar(n,w,h,style,m=0):
    c=C(w,h); d=c.sd(8,8,w-8,h-8,999); t=(c.x-8)/(w-16); v=(c.y-8)/(h-16)
    if style=='track': c.fill(d,DK,.62); c.ring(d,5,np.ones(3),.85)
    else: c.fill(d,rb(t)*.98,1); g=c.sd(20,13,w-20,8+(h-16)*.45,99); c.put(.5-g,1.,.55); c.ring(d,4,DK,.75 if style=='fill' else 1)
    c.save(n)
bar('slider_track',640,48,'track'); bar('slider_fill',640,48,'fill'); bar('loading_bar_track',1024,64,'track'); bar('loading_bar_fill',1024,64,'fill')
c=C(112,112); k=c.sd(12,10,100,98,99); c.put(1-np.clip((c.sd(14,18,98,102,99))/8,0,1),DK,.35); c.fill(k,np.array([.99,.985,.97])); c.ring(k,6,DK); k2=c.sd(36,34,76,74,99); c.fill(k2,rb((c.x-36)/40)); c.save('slider_knob')
for n,w,h,r in(('popup_panel',768,960,56),('popup_panel_wide',960,640,56),('tab',320,128,30),('text_field',640,128,26)): box(n,w,h,r,'light','normal')
box('popup_panel_dark',768,960,56,'dark','normal')

# dark_bar: loading bar and slider for the stone look
DP=np.array([(214,28,52),(242,104,20),(244,196,24),(34,178,92),(20,142,226),(58,72,214),(140,44,196)],float)/255
def deep(t): t=np.clip(t,0,.9999)*6; i=np.floor(t).astype(int); f=(t-i)[...,None]; return DP[i]*(1-f)+DP[i+1]*f
for n,w,h in(('loading_bar_dark',1024,64),('slider_dark',640,48)):
    for k in('track','fill'):
        c=C(w,h); d=c.sd(8,8,w-8,h-8,10); v=(c.y-8)/(h-16)
        if k=='track': c.fill(d,np.array([.035,.05,.055]),.94); c.ring(d,5,(.80-.35*v)[...,None]*np.array([.90,.97,1.02]))
        else: d=c.sd(15,15,w-15,h-15,5); v=(c.y-15)/(h-30); c.fill(d,deep((c.x-15)/(w-30))*(1.12-.45*v)[...,None]); g=c.sd(19,17,w-19,15+(h-30)*.34,2); c.put(.5-g,1.,.34)
        c.save(n+'_'+k)
