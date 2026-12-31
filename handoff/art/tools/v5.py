# v5.py : the wizard front and center. The only prism is on his staff: a thin white beam from the title's crystal I reaches it and comes out as hazy pastel light behind him.
import sys,math,json,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
from v4 import *
from scene import facets
def wizard_scene(W,H,tall,pcs,hero,hx,hy,hz,tip,pr,I0,name,after=None):
    """hero: picture. hx,hy: foot on the canvas (share of W,H), hz: height in px. tip: staff top inside the picture (share). pr: prism size. I0: where the beam leaves the title"""
    s=stage(W,H,tall,beam=0); x,y=s.x,s.y; hor,near=s.hor,s.near; th=H*.016; ed=(y>near)*(y<near+th)*(np.abs((x-s.cx)/s.farw)<=1)
    k=hz/hero.height; hw=hero.width*k; left=hx*W-hw*tip[2]; top=hy*H-hz; tx=left+hw*tip[0]; ty=top+hz*tip[1]; px,py=tx,ty-pr*.62
    # thin beam, soft glow
    if I0:
        bx,by=I0[0]*W,I0[1]*H; ex,ey=px-pr*.10,py-pr*.86; L=math.hypot(ex-bx,ey-by); ux,uy=(ex-bx)/L,(ey-by)/L; al=(x-bx)*ux+(y-by)*uy; dist=np.abs((x-bx)*uy-(y-by)*ux); m=(al>-4)*(al<L); w=max(1.6,W*.0021 if tall else W*.0014)
        s.im+=np.array([190,205,225.])*(np.exp(-(dist/(w*5))**2)*m*.36)[...,None]; s.add(np.array([250,252,255.]),(1-ss(w*.5,w*1.5,dist))*m*.95)
    s.pil()
    for p,c,X,Y,z in pcs: 
        if c=='black': s.place('stone',p,c,X*W,Y*H,z,refl=.22)
    im=np.asarray(s.p.convert('RGB')).astype(float); c,q,a=fan(x,y,W,H,px,py+pr*.25,pr*.62,near,W*(.72 if tall else .52),x1=W*(.5 if tall else .5)); lum=im.mean(2)/255; air=y<hor
    al=a*np.where(air,.80,.66); g=np.where(air,1.,.62+1.0*lum); im=im*(1-al[...,None]*.66)+c*(al*g)[...,None]*1.10; gl=nd.gaussian_filter(np.where(air,a,a*.5),W*.035)*.15; im=im+c*gl[...,None]
    s.im=im; f=ed[...,None]*1.; ce=haze((x-s.cx)/(W*.98)+.5,np.full(x.shape,.3)); s.im=s.im*(1-f)+(np.array([60,74,82.])*.80+ce*.22)*f; s.add(np.array([4,10,9.]),ss(near+th,near+th+2,y)*.80); s.add(np.array([170,186,196.]),(np.abs(y-near)<1.6)*(np.abs((x-s.cx)/s.farw)<=1)*.7)
    s.pil(); b4=np.asarray(s.p).astype(float)[...,:3]
    for p,c_,X,Y,z in pcs:
        if c_=='white': s.place('statuesoft',p,c_,X*W,Y*H,z,refl=.22)
    aft=np.asarray(s.p).astype(float)[...,:3]; mk=nd.gaussian_filter((np.abs(aft-b4).max(2)>14).astype(float),1.2)*(y<near+2); lum=aft.mean(2)/255; kk=(nd.gaussian_filter(a,W*.012)*mk*.46*ss(.15,.8,lum))[...,None]; aft=aft*(1-kk)+(aft*.45+c*.60)*kk
    # let the row behind him sit back a little
    s.p=Image.fromarray((aft*(1-mk[...,None]*.10)).clip(0,255).astype('uint8')).convert('RGBA')
    # a quiet dark halo so he stands clear of the light
    hi=hero.resize((round(hw),round(hz)),Image.LANCZOS); lay=Image.new('RGBA',(W,H),(0,0,0,0)); lay.paste(hi,(round(left),round(top))); A=lay.getchannel('A'); d=nd.distance_transform_edt(np.asarray(A)<100); halo=np.exp(-(d/(W*.018 if tall else W*.010))**2)*.42; s.p.alpha_composite(Image.fromarray(np.dstack([np.full((H,W,3),(8,14,16)),halo*255]).astype('uint8')))
    f_=hi.transpose(Image.FLIP_TOP_BOTTOM); fa=np.asarray(f_).astype(float).copy(); fa[...,3]*=.22*np.clip(1-np.arange(f_.height)/(f_.height*.40),0,1)[:,None]; r_=Image.new('RGBA',(W,H),(0,0,0,0)); r_.paste(Image.fromarray(fa.astype('uint8')).filter(ImageFilter.GaussianBlur(2)),(round(left),round(hy*H-hz*.012))); s.p.alpha_composite(r_)
    sh=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(sh).ellipse((hx*W-hw*.42,hy*H-hz*.05,hx*W+hw*.42,hy*H+hz*.03),fill=(4,12,16,120)); s.p.alpha_composite(sh.filter(ImageFilter.GaussianBlur(hz*.014)))
    ha=np.asarray(lay).astype(float).copy(); ed_=np.exp(-(nd.distance_transform_edt(ha[...,3]>128)/(W*.030))**2)*(ha[...,3]>128); lum=ha[...,:3].mean(2)/255; kk=(ed_*.30*ss(.3,.85,lum)*np.clip(a*1.6+.15,0,1))[...,None]; ha[...,:3]=ha[...,:3]*(1-kk)+c*kk; s.p.alpha_composite(Image.fromarray(ha.clip(0,255).astype('uint8')))
    s.cx,s.cy=px,py; crystal(s,px,py,pr); after and after(s,left,top,k); save(s,name); return px/W,py/H
WT=[('V','black',.10,.632,205),('B','black',.27,.628,200),('L','black',.73,.628,215),('T','black',.90,.632,205),('Q','white',.215,.700,300),('N','white',.120,.782,345),('D','white',.845,.785,385)]
WW=[('V','black',.315,.605,150),('B','black',.405,.60,140),('L','black',.595,.60,150),('T','black',.685,.605,145),('N','white',.245,.725,235),('Q','white',.335,.725,265),('R','white',.655,.725,225),('A','white',.755,.725,250),('K','white',.20,.862,315),('D','white',.795,.865,345)]
def hero_pic(set_='statue_hi',n='HERO'):
    q=Image.open(f'/home/user/pc/{set_}/{n}_white.png').convert('RGBA'); q=q.crop(q.getchannel('A').getbbox()); a=np.asarray(q).astype(float).copy(); l=a[...,:3].mean(2,keepdims=True)/255; a[...,:3]*=1+.10*np.clip((l-.4)/.4,0,1); return Image.fromarray(a.clip(0,255).astype('uint8'))
TIP=(.121,.004,.437)
def tall(): print(wizard_scene(1080,2160,1,WT,hero_pic(),.5,.846,1150,TIP,84,None,'loading_wizard_tall'))
def wide(): print(wizard_scene(1920,1080,0,WW,hero_pic(),.505,.905,640,TIP,54,None,'loading_wizard_wide'))
def conjure(size,cx,by,palm):
    """a dragon piece made of pale light, whole at the top, still gathering at the bottom. cx,by,palm in hero picture shares"""
    def go(s,left,top,k):
        hp=hero_pic(n='HEROP'); W,H=s.p.size; X=left+hp.width*k*cx; Y=top+hp.height*k*by; px_,py_=left+hp.width*k*palm[0],top+hp.height*k*palm[1]
        d=Image.open('/home/user/pc/statue_hi/D_white.png').convert('RGBA'); d=d.crop(d.getchannel('A').getbbox()); d=d.resize((round(d.width*size/d.height),round(size)),Image.LANCZOS); L=Image.new('RGBA',(W,H),(0,0,0,0)); L.paste(d,(round(X-d.width/2),round(Y-size))); a=np.asarray(L).astype(float); A=a[...,3]/255; lum=a[...,:3].mean(2)/255; body=A*ss(.30,.62,lum); yy,xx=np.mgrid[0:H,0:W].astype(float)
        v=np.clip((yy-(Y-size))/size,0,1); n1=cloud(H,W,size*.055,5); n2=cloud(H,W,size*.13,6)
        # whole down to the chest, then breaks into drifting light
        keep=1-ss(-.10,.10,(v-.80)+.10*(.6*n1+.6*n2)); body=body*np.where(v<.55,1,keep); inside=A*np.where(v<.55,1,keep)
        rim=np.clip(nd.gaussian_filter(inside,size*.004)-nd.gaussian_filter(inside,size*.016),0,1)*2.2
        im=np.asarray(s.p.convert('RGB')).astype(float)
        dk=np.clip(nd.gaussian_filter(A,size*.045)*1.5,0,1)*.62; im=im*(1-dk[...,None])+np.array([8,15,17.])*dk[...,None]                 # quiet pocket so the light reads
        hz=haze(np.clip((xx-X)/(d.width*1.25)+.5+.05*n2,0,1),np.full((H,W),.62)); core=np.array([250,253,255.])*.72+hz*.28
        gl=nd.gaussian_filter(inside,size*.035)*.5+nd.gaussian_filter(inside,size*.12)*.5; im=im+(hz*.6+np.array([225,238,255.])*.4)*(gl*.62)[...,None]
        t=(body*(.70+.30*lum)*(1-.16*v))[...,None]; im=im*(1-t)+core*t; im=im+(255-im)*np.clip(rim*1.0,0,1)[...,None]
        # sparks and two ribbons rising from the palm into the base
        r=np.random.default_rng(4); sp=np.zeros((H,W))
        for i in range(46): q=r.uniform(0,1); sx=px_+(X-px_)*q+np.clip(r.normal(),-1.6,1.9)*size*(.035+.15*q); sy=py_+(Y-size*.10-py_)*q; z=size*r.uniform(.004,.0105); x0,x1,y0,y1=[int(b) for b in(sx-6*z,sx+6*z+1,sy-6*z,sy+6*z+1)]; g=np.exp(-((xx[y0:y1,x0:x1]-sx)**2+(yy[y0:y1,x0:x1]-sy)**2)/(z*z)); sp[y0:y1,x0:x1]=np.maximum(sp[y0:y1,x0:x1],g*r.uniform(.5,1))
        for ph,am in((0.,1.),(np.pi,.8)):
            u=np.linspace(0,1,300); amp=size*(.045+.16*u)*am; wx=px_+(X-px_)*u+np.sin(u*np.pi*1.7+ph)*amp; wy=py_-size*.03+(Y-size*.13-py_)*u-np.cos(u*np.pi*1.7+ph)*amp*.28; l=Image.new('L',(W*3,H*3),0); dd=ImageDraw.Draw(l)
            for (a1,b1,u1) in zip(wx,wy,u): rr_=3*size*.0125*np.sin(np.pi*min(1,u1*.92+.06))+1; dd.ellipse((a1*3-rr_,b1*3-rr_,a1*3+rr_,b1*3+rr_),fill=255)
            m=np.asarray(l.resize((W,H),Image.LANCZOS))/255.; sp=np.maximum(sp,np.maximum(m*.62,nd.gaussian_filter(m,size*.012)*.9))
        sp2=nd.gaussian_filter(sp,size*.02); im=im+(255-im)*np.clip(sp*.95,0,1)[...,None]+hz*(sp2*.55)[...,None]
        # soft light on the palm, sleeve and robe
        hm=Image.new('L',(W,H),0); hh=hp.resize((round(hp.width*k),round(hp.height*k)),Image.LANCZOS); hm.paste(hh.getchannel('A'),(round(left),round(top))); hm=np.asarray(hm)/255.; ds=np.hypot((xx-px_)/1.25,yy-(py_-size*.05)); lu=im.mean(2)/255; g=np.exp(-(ds/(size*.42))**2)*hm*ss(.18,.7,lu)*.55; im=im+(np.array([252,253,255.])*.7+hz*.3-im)*np.clip(g,0,1)[...,None]
        s.p=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA')
    return go
def conjure2(size,cx,by,palm,solid,n='HEROQ'):
    """version 2: no squiggles. icy blue light above the open palm, thin wisps into the base. solid=marble dragon with a dark outline, else pale light"""
    ICE=np.array([150,208,255.])
    def go(s,left,top,k):
        hp=hero_pic(n=n); W,H=s.p.size; X=left+hp.width*k*cx; Y=top+hp.height*k*by; px_,py_=left+hp.width*k*palm[0],top+hp.height*k*palm[1]; yy,xx=np.mgrid[0:H,0:W].astype(float)
        d=Image.open('/home/user/pc/statue_hi/D_white.png').convert('RGBA'); d=d.crop(d.getchannel('A').getbbox()); d=d.resize((round(d.width*size/d.height),round(size)),Image.LANCZOS); L=Image.new('RGBA',(W,H),(0,0,0,0)); L.paste(d,(round(X-d.width/2),round(Y-size))); a=np.asarray(L).astype(float); A=a[...,3]/255; lum=a[...,:3].mean(2)/255
        v=np.clip((yy-(Y-size))/size,0,1); n1=cloud(H,W,size*.05,5); n2=cloud(H,W,size*.12,6); keep=1-ss(.74,1.0,v+.018*n2); fo=1-ss(.66,.84,v); im=np.asarray(s.p.convert('RGB')).astype(float)
        hh=hp.resize((round(hp.width*k),round(hp.height*k)),Image.LANCZOS); hm=Image.new('L',(W,H),0); hm.paste(hh.getchannel('A'),(round(left),round(top))); hm=np.asarray(hm)/255.
        dk=np.clip(nd.gaussian_filter(A,size*(.085 if solid else .045))*(1.9 if solid else 1.5),0,1)*(.80 if solid else .62)*(1-hm*.85)*(1-.75*ss(Y-size*.30,Y-size*.02,yy)); im=im*(1-dk[...,None])+np.array([8,15,18.])*dk[...,None]
        # thin wisps, starting a little above the fingers so the hand stays clear
        y0=py_-size*.10; wsp=np.zeros((H,W)); r=np.random.default_rng(8)
        for i,(o0,o1,ph,wd) in enumerate(((-.055,-.17,.3,.007),(-.012,-.055,1.4,.010),(.028,.060,2.4,.0085),(.062,.175,3.3,.0065))):
            u=np.linspace(0,1,240); wx=px_+o0*size+(X+o1*size-px_-o0*size)*(u*u*(3-2*u))+np.sin(u*np.pi*1.25+ph)*size*.030; wy=y0+(Y-size*.06-y0)*u; l=Image.new('L',(W*3,H*3),0); dd=ImageDraw.Draw(l)
            for a1,b1,u1 in zip(wx,wy,u): rr_=3*size*wd*np.sin(np.pi*np.clip(u1*.9+.05,0,1))**1.2+.4; dd.ellipse((a1*3-rr_,b1*3-rr_,a1*3+rr_,b1*3+rr_),fill=255)
            m=np.asarray(l.resize((W,H),Image.LANCZOS))/255.; wsp=np.maximum(wsp,nd.gaussian_filter(m,size*.006)*.9)
        mid=(py_-size*.08+Y-size*.05)/2; hv=abs(py_-Y)*.62; g1=np.exp(-((xx-(px_+(X-px_)*np.clip((py_-yy)/(py_-Y+1),0,1)))/(size*.17))**2-((yy-mid)/hv)**2)*1.15+.55*np.exp(-((xx-px_)/(size*.20))**2-((yy-(py_-size*.09))/(size*.06))**2); mist=1.25*np.exp(-((xx-X)/(size*.34))**2-((yy-(Y-size*.02))/(size*.10))**2)*(.85+.10*n1).clip(0,1.3)
        im=im+ICE*(g1*(.50*(1-hm)+.16*hm)+mist*(.60 if solid else .42))[...,None]; t=(wsp*.85*(1-hm*.75))[...,None]; im=im*(1-t)+np.array([206,234,255.])*t; im=im+ICE*(nd.gaussian_filter(wsp,size*.02)*.55)[...,None]
        if solid:
            inn=A*keep; o_=np.clip(size*.017+.5-nd.distance_transform_edt(A<.5),0,1)*fo; gl=nd.gaussian_filter(A*keep,size*.05); im=im+ICE*(gl*.42*(1-o_))[...,None]; im=im*(1-o_[...,None])+np.array([6,10,15.])*o_[...,None]
            c=a[...,:3]*(1+.14*np.clip((lum-.4)/.4,0,1))[...,None]; e=np.exp(-(nd.distance_transform_edt(A>.5)/(size*.032))**2)*(lum>.35); low=ss(.62,.92,v); c=c+(ICE*.9+25-c)*np.clip(np.maximum(e*.55,low*.88),0,.92)[...,None]; im=im*(1-inn[...,None])+c*inn[...,None]
            ring=np.clip(nd.gaussian_filter(o_,1)*0+np.exp(-((nd.distance_transform_edt(A<.5)-size*.021)/(size*.006))**2),0,1)*fo; im=im+(ICE-im)*(ring*.60)[...,None]
        else:
            hz=haze(np.clip((xx-X)/(d.width*1.25)+.5+.05*n2,0,1),np.full((H,W),.62)); low=ss(.66,.92,v); body=A*np.maximum(ss(.30,.62,lum),low*.75)*keep; inside=A*keep; rim=np.clip(nd.gaussian_filter(inside,size*.004)-nd.gaussian_filter(inside,size*.016),0,1)*2.2; core=np.array([246,251,255.])*.70+ICE*.16+hz*.14
            gl=nd.gaussian_filter(inside,size*.035)*.5+nd.gaussian_filter(inside,size*.12)*.5; im=im+(ICE*.65+hz*.35)*(gl*.62)[...,None]; t=(body*(.72+.28*lum)*(1-.12*v))[...,None]; im=im*(1-t)+core*t; im=im+(255-im)*np.clip(rim,0,1)[...,None]
        sp=np.zeros((H,W))
        for i in range(22): q=r.uniform(.15,1); sx=px_+(X-px_)*q+np.clip(r.normal(),-1.7,1.7)*size*(.06+.13*q); sy=y0+(Y-size*.04-y0)*q; z=size*r.uniform(.003,.0075); sp=np.maximum(sp,np.exp(-((xx-sx)**2+(yy-sy)**2)/(z*z))*r.uniform(.5,1)) if hm[int(min(sy,H-1)),int(min(sx,W-1))]<.5 else sp
        im=im+(np.array([225,242,255.])-im)*np.clip(sp,0,1)[...,None]+ICE*(nd.gaussian_filter(sp,size*.015)*.5)[...,None]
        lu=im.mean(2)/255; ds=np.hypot((xx-px_)/1.2,yy-(py_-size*.12)); g=np.exp(-(ds/(size*.36))**2)*hm*ss(.18,.7,lu)*.50; im=im+(ICE*.55+np.array([240,248,255.])*.45-im)*np.clip(g,0,1)[...,None]
        s.p=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA')
    return go
TQ=lambda: json.load(open('/home/user/pc/palm2.json'))
def tall3(): t=TQ(); wizard_scene(1080,2160,1,[p for p in WT if p[0] not in('D','L','T')]+[('R','white',.845,.785,300)],hero_pic(n='HEROQ'),.5,.846,1150,t['tip'],84,None,'loading_conjure2_tall',conjure2(312,*t['tall'],t['palm'],0))
def wide3(): t=TQ(); wizard_scene(1920,1080,0,[p for p in WW if p[0] not in('D','L','R','A','T')]+[('T','black',.735,.605,145),('R','white',.715,.725,225),('A','white',.822,.725,250),('B','white',.905,.865,300)],hero_pic(n='HEROQ'),.505,.905,640,t['tip'],54,None,'loading_conjure2_wide',conjure2(196,*t['wide'],t['palm'],1))
def show3():
    import preview as p; K=dict(dark=True,fill='loading_bar_frost_fill'); T='title-v3-roman-steel'; A=p.comp('loading_conjure_tall',T,0,**K); B=p.comp('loading_conjure2_tall',T,0,**K); C=p.comp('loading_conjure_wide',T,0,**K); E=p.comp('loading_conjure2_wide',T,0,**K); E.save('ce3.png'); B.save('cb3.png')
    q=Image.new('RGB',(1930,1500)); q.paste(B.resize((750,1500),Image.LANCZOS),(0,0)); q.paste(E.resize((1170,658),Image.LANCZOS),(760,0)); q.paste(B.resize((390,780),Image.LANCZOS),(760,690)); q.paste(B.crop((560,860,1080,1520)).resize((400,508),Image.LANCZOS),(1160,680)); q.paste(E.crop((880,440,1320,960)).resize((360,425),Image.LANCZOS),(1565,680)); q.save('t.png')
TP=lambda: json.load(open('/home/user/pc/palm.json'))
def tall2(): t=TP(); wizard_scene(1080,2160,1,[p for p in WT if p[0] not in('D','L','T')]+[('R','white',.845,.785,300)],hero_pic(n='HEROP'),.5,.846,1150,t['tip'],84,None,'loading_conjure_tall',conjure(335,t['cx'],t['by'],t['palm']))
def wide2(): t=TP(); wizard_scene(1920,1080,0,[p for p in WW if p[0] not in('D','L','R','A','T')]+[('T','black',.735,.605,145),('R','white',.700,.725,225),('A','white',.810,.725,250),('B','white',.905,.865,300)],hero_pic(n='HEROP'),.505,.905,640,t['tip'],54,None,'loading_conjure_wide',conjure(205,t['cx'],t['by'],t['palm']))
def show2():
    import preview as p; K=dict(dark=True,fill='loading_bar_frost_fill'); T='title-v3-roman-steel'; A=p.comp('loading_wizard_tall',T,0,**K); B=p.comp('loading_conjure_tall',T,0,**K); C=p.comp('loading_wizard_wide',T,0,**K); E=p.comp('loading_conjure_wide',T,0,**K)
    o=Image.new('RGB',(1530,1500+30+430),(9,12,14)); o.paste(A.resize((750,1500),Image.LANCZOS),(0,0)); o.paste(B.resize((750,1500),Image.LANCZOS),(780,0)); o.paste(C.resize((750,422),Image.LANCZOS),(0,1530)); o.paste(E.resize((750,422),Image.LANCZOS),(780,1530)); o.save(R+'title/wizard-now-and-conjuring-a-dragon.png',optimize=True)
    q=Image.new('RGB',(1930,1500)); q.paste(B.resize((750,1500),Image.LANCZOS),(0,0)); q.paste(E.resize((1170,658),Image.LANCZOS),(760,0)); q.paste(B.resize((390,780),Image.LANCZOS),(760,690)); q.paste(B.crop((560,900,1080,1560)).resize((640,812),Image.LANCZOS),(1180,680)); q.save('t.png'); E.save('ce.png'); B.save('cb.png')
def show():
    import preview as p; K=dict(dark=True,fill='loading_bar_frost_fill'); A=p.comp('loading_wizard_tall','title-v3-roman-steel',0,**K); C=p.comp('loading_wizard_wide','title-v3-roman-steel',0,**K); q=Image.new('RGB',(1930,1500)); q.paste(A.resize((750,1500),Image.LANCZOS),(0,0)); q.paste(C.resize((1160,653),Image.LANCZOS),(765,0)); q.paste(A.resize((390,780),Image.LANCZOS),(765,680)); q.paste(C.resize((390,219),Image.LANCZOS),(1200,680)); q.save('t.png')
IT=(.150,.188)
def icon(tag='wizard',z=2.05,cx=590,top=60,pr=165):
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,y=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(y-420)/640)))[...,None]
    q=Image.open('/home/user/pc/statue_hi/HEROI_white.png').convert('RGBA'); q=q.crop(q.getchannel('A').getbbox()); q=q.resize((round(N*z*q.width/q.height),round(N*z)),Image.LANCZOS); left=cx-q.width*.437; tx=left+q.width*IT[0]; ty=top+q.height*IT[1]; px,py=tx,ty-pr*.62
    c,qq,a=fan(x,y,N,N,px,py,pr*.6,1040,820,seed=21,x1=560); a=np.clip(a*1.5,0,.96); s.im=s.im*(1-a[...,None]*.9)+c*a[...,None]*.95; s.pil()
    o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(left),top)); e=Image.new('RGBA',(N,N),(5,8,12,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o); crystal(s,px,py,pr); im=s.p.convert('RGB')
    for k in(1024,512,192,64): im.resize((k,k),Image.LANCZOS).save(R+f'screens/app_icon_{tag}_{k}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save(R+f'title/logo-mark-{tag}.png')
    o=Image.new('RGB',(1500,900),(235,236,240))
    for i,t in enumerate(('carved',tag)):
        X=i*750+20
        for k,Y in((560,20),(192,600),(64,600),(48,700)): b=Image.open(R+f'title/logo-mark-{t}.png').resize((k,k),Image.LANCZOS); o.paste(b,(X+(0 if k>=192 else 230),Y),b)
    o.save('t.png')
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
# ---- redrawn wizards (Dec 24, 12:15 PM): whole figure drawn again, natural left hand
RW={'1':dict(tip=(.1158,.004,.4316),palm=(.900,.512),cx=.965,by=.452),'2':dict(tip=(.1083,.004,.4161),palm=(.935,.560),cx=1.03,by=.520),'4':dict(tip=(.1206,.004,.4496),palm=(.965,.500),cx=.985,by=.432)}
def tall4(i): t=RW[i]; wizard_scene(1080,2160,1,[p for p in WT if p[0] not in('D','L','T')]+[('R','white',.845,.785,300)],hero_pic(n='HERO'+i),.5,.846,1150,t['tip'],84,None,f'loading_redraw{i}_tall',conjure2(312,t['cx'],t['by'],t['palm'],0,'HERO'+i))
def wide4(i): t=RW[i]; wizard_scene(1920,1080,0,[p for p in WW if p[0] not in('D','L','R','A','T')]+[('T','black',.735,.605,145),('R','white',.715,.725,225),('A','white',.822,.725,250),('B','white',.905,.865,300)],hero_pic(n='HERO'+i),.505,.905,640,t['tip'],54,None,f'loading_redraw{i}_wide',conjure2(196,t['cx'],t['by'],t['palm'],1,'HERO'+i))
