# logofinal2.py : final files of the picked crystal logo: frosted crystal everywhere, rainbow crystal in the browser tab, no beam. Same file names as the green one had.
import cry3; from cry3 import *; import shutil,os
from dnlogo2 import R,S,facets,ss; from ui2 import F
L=Image.LANCZOS; sv=lambda i,f:i.save(f,optimize=True); O=R+'logo-final/'; P=O+'for-the-game/'; [os.makedirs(P+d,exist_ok=True) for d in('public/icons','src/assets')]
for d in ('app-icon','browser-tab','logo-mark','share-picture','vector'): os.makedirs(O+d,exist_ok=True)
FR=.62
def ice(v): cry.MODE['ice']=v
def piece(px):   # one clear-background dragon; color a little deeper as it gets smaller
    if px>=128: ice(FR); return full(outline=28)
    if px>=80: ice(.50); return full(outline=30,mouthw=24)
    ice(.34); return full(outline=34,lines=1.3,edges=0,mouthw=28)
def dragon_w(h,px=None): w=round(h*VB[2]/VB[3]); return png(piece(px or h),w)
def square(k): d=dragon_w(round(k*.985)); q=Image.new('RGBA',(k,k),(0,0,0,0)); q.alpha_composite(d,((k-d.width)//2,(k-d.height)//2)); return q
def appicon(k,sz=2580): ice(FR if k>=160 else .5); return png(tile(sz),k).convert('RGB')
def rounded(k): return rnd(appicon(k),'s')
for k in(1024,512,192,180,167,152,120): sv(appicon(k),O+f'app-icon/app-icon-{k}.png')
for k in(1024,512,192): sv(rounded(k),O+f'app-icon/app-icon-rounded-{k}.png')
for k in(512,192): sv(appicon(k,3250),O+f'app-icon/app-icon-android-safe-{k}.png')
T={k:head(k,.12) for k in(16,32,48,64)}
for k,i in T.items(): sv(i,O+f'browser-tab/tab-{k}.png')
T[64].save(O+'browser-tab/favicon.ico',sizes=[(k,k) for k in T],append_images=[T[k] for k in(16,32,48)])
for k in(2048,1024,512,256,128,88,64,44,32): sv(square(k),O+f'logo-mark/dragon-{k}.png')
c=lambda a,b: shutil.copy(O+a,P+b)
c('app-icon/app-icon-rounded-192.png','public/icons/icon-192.png'); c('app-icon/app-icon-rounded-512.png','public/icons/icon-512.png'); c('app-icon/app-icon-android-safe-512.png','public/icons/icon-maskable-512.png'); c('app-icon/app-icon-180.png','public/apple-touch-icon.png'); c('browser-tab/favicon.ico','public/favicon.ico'); c('app-icon/app-icon-rounded-1024.png','src/assets/app-icon.png'); c('logo-mark/dragon-1024.png','src/assets/logo.png')
d=dragon_w(174,44); q=Image.new('RGBA',(176,176),(0,0,0,0)); q.alpha_composite(d,((176-d.width)//2,1)); sv(q,O+'logo-mark/dragon-header-176.png'); c('logo-mark/dragon-header-176.png','src/assets/logo-small.png')
# vectors
W=lambda n,s: open(O+'vector/'+n,'w').write(s)
W('dragon.svg',piece(512)); W('dragon-small.svg',piece(44)); ice(FR); W('app-icon.svg',tile(2580)); W('app-icon-android-safe.svg',tile(3250)); W('tab-16.svg',tiny(.12)); W('tab-32-48.svg',small(.12))
def title(kind): t=Image.open(R+f'title/title-v3-roman-steel_{kind}.png').convert('RGBA'); return t.crop(t.getchannel('A').point(lambda v:255*(v>90)).getbbox())
def fit(i,w=None,h=None): k=w/i.width if w else h/i.height; return i.resize((round(i.width*k),round(i.height*k)),L)
t1,t2=title('one-line'),title('stacked')
def line(h): dh=round(h*.97); d=dragon_w(dh); tt=fit(t1,h=round(h*.53)); g=round(h*.11); q=Image.new('RGBA',(d.width+g+tt.width,h),(0,0,0,0)); q.alpha_composite(d,(0,(h-dh)//2)); q.alpha_composite(tt,(d.width+g,(h-tt.height)//2+round(h*.03))); return q
for h in(400,160,88): sv(line(h),O+f'logo-mark/dragon-with-title-one-line-{h}.png')
d=dragon_w(900); tt=fit(t2,w=1100); q=Image.new('RGBA',(1100,940+tt.height),(0,0,0,0)); q.alpha_composite(d,((1100-d.width)//2,0)); q.alpha_composite(tt,(0,940)); sv(q,O+'logo-mark/dragon-over-title.png'); over=q
def share(W,H):
    s=S(W,H,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; f=facets(max(W,H),max(W,H),9,5,10,56,(.42,1.22,.90))[:H,:W]; r=np.hypot((x-W*.27)/(W*.42),(y-H*.45)/(H*.75)); s.im=f*.95+np.array([14,74,55.])*np.exp(-(r/.8)**2)[...,None]*.95+np.array([3,18,14.]); s.im*=(1-.5*ss(.5,1.25,np.hypot((x-W/2)/(W*.62),(y-H/2)/(H*.72))))[...,None]; s.pil()
    d=dragon_w(int(H*(.80 if W/H<1.7 else .90))); s.p.alpha_composite(d,(int(W*.045),int((H-d.height)/2))); x0=int(W*.045)+d.width+int(W*.02); w=int(W*.96)-x0; t=fit(t2,w=w); lh=int(W*.021); y0=int((H-t.height-lh*2.6)/2); s.p.alpha_composite(t,(x0,y0)); D=ImageDraw.Draw(s.p); D.text((x0+w/2,y0+t.height+lh*1.9),'Design your own chess variant',font=F('Medium',int(lh*1.3)),fill=(222,232,230),anchor='mm'); return s.p.convert('RGB')
a=share(1536,1024); b=share(1200,630); a.save(O+'share-picture/share-1536x1024.jpg',quality=90); b.save(O+'share-picture/share-1200x630.jpg',quality=90); a.save(P+'public/og-banner.jpg',quality=88); a.save(P+'src/assets/og-banner.jpg',quality=88)
# check sheet, everything read back from the saved files
C=Image.new('RGB',(2000,1500),(13,19,25)); D=ImageDraw.Draw(C); D.rectangle((0,1120,2000,1500),fill=(246,247,249)); C.paste(fit(a,h=500),(0,0)); C.paste(fit(b,h=400),(770,0)); z=fit(Image.open(O+'logo-mark/dragon-over-title.png'),h=500); C.paste(z,(1560,0),z)
g=lambda p: Image.open(O+p).convert('RGBA')
for y in (530,1130):
    x=10
    for i in (fit(g('for-the-game/public/icons/icon-512.png'),h=190),rnd(fit(g('for-the-game/public/icons/icon-maskable-512.png').convert('RGB'),h=190),'o'),fit(g('for-the-game/public/apple-touch-icon.png'),h=120),g('logo-mark/dragon-128.png'),g('logo-mark/dragon-88.png'),fit(g('for-the-game/src/assets/logo-small.png'),h=88),fit(g('for-the-game/src/assets/logo-small.png'),h=44),g('logo-mark/dragon-64.png'),g('logo-mark/dragon-44.png'),g('logo-mark/dragon-32.png'),g('browser-tab/tab-64.png'),g('browser-tab/tab-48.png'),g('browser-tab/tab-32.png'),g('browser-tab/tab-16.png'),fit(g('logo-mark/dragon-512.png'),h=340)): C.paste(i,(x,y),i); x+=i.width+18
    z=g('logo-mark/dragon-with-title-one-line-88.png'); C.paste(z,(10,y+230),z); z=g('logo-mark/dragon-with-title-one-line-160.png'); C.paste(z,(560,y+200),z)
C.save('t.png'); f=Image.open(O+'browser-tab/favicon.ico'); print(f.info.get('sizes'))
