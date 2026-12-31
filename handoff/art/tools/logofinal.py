# logofinal.py : every final file of the picked logo (dragon knight, green, prism eye). File names match the game's own, so they drop in.
from dnlogo2 import *; from dnshow2 import mark; import shutil
O=R+'logo-final/'; P=O+'for-the-game/'; [os.makedirs(P+d,exist_ok=True) for d in('public/icons','src/assets')]; [os.makedirs(O+d,exist_ok=True) for d in('app-icon','browser-tab','logo-mark','share-picture')]
L=Image.LANCZOS; I=icon('final',0); sv=lambda i,f:i.save(f,optimize=True)
for k in(1024,512,192,180,167,152,120): sv(I.resize((k,k),L),O+f'app-icon/app-icon-{k}.png')
rd_=rounded(I); [sv(rd_.resize((k,k),L),O+f'app-icon/app-icon-rounded-{k}.png') for k in(1024,512,192)]
M=icon('mask',0,w=566,dx=8,y=154); [sv(M.resize((k,k),L),O+f'app-icon/app-icon-android-safe-{k}.png') for k in(512,192)]
sv(rd_.resize((192,192),L),P+'public/icons/icon-192.png'); sv(rd_.resize((512,512),L),P+'public/icons/icon-512.png'); sv(M.resize((512,512),L),P+'public/icons/icon-maskable-512.png'); sv(I.resize((180,180),L),P+'public/apple-touch-icon.png'); sv(rd_,P+'src/assets/app-icon.png')
# browser tab: the whole piece from 32 px up, the head alone at 16
def head16():
    N=256; q=q0.crop(BB); q=q.crop((0,0,q.width,int(q.height*.60))); s=Image.new('RGB',(N,N),(20,84,64)); w=int(N*1.02); q=q.resize((w,round(q.height*w/q.width)),L); o=outlined(q,12); s.paste(o,((N-o.width)//2,(N-o.height)//2),o); m=Image.new('L',(N,N),0); ImageDraw.Draw(m).rounded_rectangle((0,0,N,N),46,fill=255); s=s.convert('RGBA'); s.putalpha(m); return s.resize((16,16),L)
T={16:head16(),**{k:tab(0,k) for k in(32,48,64)}}
for k,i in T.items(): sv(i,O+f'browser-tab/tab-{k}.png')
T[64].save(O+'browser-tab/favicon.ico',sizes=[(k,k) for k in T],append_images=[T[k] for k in(16,32,48)]); shutil.copy(O+'browser-tab/favicon.ico',P+'public/favicon.ico')
# mark on clear background, square, and beside the title
m=mark(256); 
def square(k): q=Image.new('RGBA',(1100,1100),(0,0,0,0)); h=1080; z=m.resize((round(m.width*h/m.height),h),L); q.alpha_composite(z,((1100-z.width)//2,10)); return q.resize((k,k),L)
for k in(1024,512,256,128,88,44): sv(square(k),O+f'logo-mark/dragon-{k}.png')
sv(square(1024),P+'src/assets/logo.png')
def title(kind): t=Image.open(R+f'title/title-v3-roman-steel_{kind}.png').convert('RGBA'); return t.crop(t.getchannel('A').point(lambda v:255*(v>90)).getbbox())
def fit(i,w=None,h=None): k=w/i.width if w else h/i.height; return i.resize((round(i.width*k),round(i.height*k)),L)
t=title('one-line'); z=fit(m,h=600); tt=fit(t,h=330); q=Image.new('RGBA',(z.width+70+tt.width,620),(0,0,0,0)); q.alpha_composite(z,(0,10)); q.alpha_composite(tt,(z.width+70,(620-tt.height)//2+20))
for h in(400,160,88): sv(fit(q,h=h),O+f'logo-mark/dragon-with-title-one-line-{h}.png')
s_=title('stacked'); z=fit(m,h=900); tt=fit(s_,w=1100); q=Image.new('RGBA',(1100,900+40+tt.height),(0,0,0,0)); q.alpha_composite(z,((1100-z.width)//2,0)); q.alpha_composite(tt,(0,940)); sv(q,O+'logo-mark/dragon-over-title.png')
# share picture
from ui2 import F
def share(W,H):
    s=S(W,H,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; f=facets(max(W,H),max(W,H),9,5,10,56,(.42,1.22,.90))[:H,:W]; r=np.hypot((x-W*.27)/(W*.42),(y-H*.45)/(H*.75)); s.im=f*.95+np.array([14,74,55.])*np.exp(-(r/.8)**2)[...,None]*.95+np.array([3,18,14.]); s.im*=(1-.5*ss(.5,1.25,np.hypot((x-W/2)/(W*.62),(y-H/2)/(H*.72))))[...,None]; s.pil()
    d=fit(m,h=int(H*(.86 if W/H<1.7 else .92))); s.p.alpha_composite(d,(int(W*.045),int((H-d.height)/2))); x0=int(W*.045)+d.width+int(W*.02); w=int(W*.96)-x0; t=fit(s_,w=w); lh=int(W*.021); y0=int((H-t.height-lh*2.6)/2); s.p.alpha_composite(t,(x0,y0)); D=ImageDraw.Draw(s.p); D.text((x0+w/2,y0+t.height+lh*1.9),'Design your own chess variant',font=F('Medium',lh*1.25 if 0 else int(lh*1.3)),fill=(222,232,230),anchor='mm'); return s.p.convert('RGB')
a=share(1536,1024); b=share(1200,630); a.save(O+'share-picture/share-1536x1024.jpg',quality=90); b.save(O+'share-picture/share-1200x630.jpg',quality=90); a.save(P+'public/og-banner.jpg',quality=88); a.save(P+'src/assets/og-banner.jpg',quality=88)
# check sheet
C=Image.new('RGB',(1900,1480),(28,34,38)); D=ImageDraw.Draw(C); D.rectangle((0,1020,1900,1480),fill=(236,238,242)); C.paste(fit(a,h=560),(0,0)); C.paste(fit(b,h=440),(860,0))
xx=0
for i in (rd_.resize((260,260),L),M.resize((260,260),L),I.resize((180,180),L),T[64].resize((64,64)),T[48],T[32],T[16],T[16].resize((128,128),0),T[32].resize((128,128),0)): C.paste(i,(xx+10,600),i if i.mode=='RGBA' else None); C.paste(i,(xx+10,1200),i if i.mode=='RGBA' else None); xx+=i.width+16
xx=10
for i in (square(44),square(88),square(128),fit(q,h=300),Image.open(O+'logo-mark/dragon-with-title-one-line-88.png')): C.paste(i,(xx,880-i.height//2+60 if i.height<200 else 880),i) if i.height<200 else None; C.paste(i,(xx,1040),i) if i.height<200 else None; xx+=i.width+20 if i.height<200 else 0
C.paste(fit(q,h=420),(1500,500),fit(q,h=420)); C.save('t.png')
