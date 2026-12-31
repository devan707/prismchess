# icons_app.py : knight, wizard and dragon app icons, and the comparison picture. No prism except on the wizard's staff.
import sys; from v4 import *; from scene import facets
from PIL import ImageFont
def mk(pc,tag,w=1000,dx=0,y=60,fy=.40,ol=17):
    N=1024; s=S(N,N,.5,.5,.36,300,.9,.5); x,yy=s.x,s.y; s.im=facets(N,N,9,5,10,56,(.40,1.0,.80)); s.im*=(1-.62*ss(.3,1.1,np.hypot((x-512)/620,(yy-420)/640)))[...,None]
    # frosted light from behind, no visible source
    n=cloud(N,N,220,4); r=np.hypot((x-512)/520,(yy-N*fy)/470); a=np.exp(-(r/1.08)**3.2)*(.90+.05*n); c=haze(np.clip((x-512)/1050+.5+.05*n,0,1),np.clip(.16+.34*np.exp(-(r/.5)**2),0,1)); s.im=s.im*(1-a[...,None]*.9)+c*a[...,None]*.95; s.pil()
    q=Image.open(f'/home/user/pc/statue_hi/{pc}_white.png').convert('RGBA'); q=q.crop(q.getchannel('A').getbbox()); q=q.resize((w,round(q.height*w/q.width)),Image.LANCZOS); z=np.asarray(q).astype(float).copy(); l=z[...,:3].mean(2,keepdims=True)/255; z[...,:3]*=1+.12*np.clip((l-.4)/.4,0,1); q=Image.fromarray(z.clip(0,255).astype('uint8'))
    o=Image.new('RGBA',(N,N),(0,0,0,0)); o.paste(q,(int(512-w/2+dx),y)); e=Image.new('RGBA',(N,N),(5,8,12,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(ol)).filter(ImageFilter.GaussianBlur(1.2))); s.p.alpha_composite(e); s.p.alpha_composite(o); im=s.p.convert('RGB')
    for k in(1024,512,192,64,32): im.resize((k,k),Image.LANCZOS).save(R+f'screens/app_icon_{tag}_{k}.png')
    r_=Image.new('L',(N,N),0); ImageDraw.Draw(r_).rounded_rectangle((0,0,N,N),220,fill=255); L=im.convert('RGBA'); L.putalpha(r_); L.save(R+f'title/logo-mark-{tag}.png')
def show(T):
    from ui2 import F
    # plain made-up neighbours
    def nb(c,kind):
        q=Image.new('RGBA',(512,512),(0,0,0,0)); d=ImageDraw.Draw(q); d.rounded_rectangle((0,0,511,511),110,fill=c); w=(255,255,255,255)
        if kind==0: d.ellipse((130,130,382,382),outline=w,width=44)
        if kind==1: d.rounded_rectangle((110,160,402,352),30,outline=w,width=36); d.line((120,175,256,280,392,175),fill=w,width=36)
        if kind==2: d.polygon([(190,140),(390,256),(190,372)],fill=w)
        if kind==3: [d.rounded_rectangle((130,140+i*90,382,180+i*90),20,fill=w) for i in range(3)]
        return q
    NB=[nb((52,120,246,255),0),nb((40,168,96,255),1),nb((226,84,60,255),2),nb((120,126,140,255),3)]
    W=1500; o=Image.new('RGB',(W,1330),(14,18,20)); d=ImageDraw.Draw(o); m=[Image.open(R+f'title/logo-mark-{t}.png') for t,_ in T]
    for i,(t,n) in enumerate(T): X=30+i*490; q=m[i].resize((460,460),Image.LANCZOS); o.paste(q,(X,64),q); d.text((X,18),n,font=F('SemiBold',30),fill=(225,230,238))
    for j,(bg,tx) in enumerate((((22,27,32),(190,198,208)),((238,239,243),(70,74,86)))):
        y=560+j*385; d.rectangle((0,y,W,y+370),fill=bg); d.text((30,y+16),'Home screen size',font=F('Medium',22),fill=tx); d.text((30,y+246),'Browser tab size',font=F('Medium',22),fill=tx)
        row=[NB[0],m[0],NB[1],m[1],NB[2],m[2],NB[3]]
        for i,q in enumerate(row): z=q.resize((150,150),Image.LANCZOS); o.paste(z,(30+i*208,y+64),z)
        for i,q in enumerate(row): z=q.resize((48,48),Image.LANCZOS); o.paste(z,(30+i*208+51,y+296),z)
    o.save(R+'title/app-icons-compared.png',optimize=True); o.save('t.png')
if __name__=='__main__':
    mk('D','dragon',w=1560,y=62,fy=.42,ol=21); mk('N','knight',w=720,dx=-6,y=62,fy=.45,ol=21); show([('knight','Knight'),('wizard','Wizard'),('dragon','Dragon')])
