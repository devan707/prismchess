# dnshow.py : the choice picture for the dragon logo. Two app icons, each at real home-screen and tab size, and the logo mark beside the carved title on the dark menu bar.
from dnlogo2 import *; from dark import page,put,face
import sys
def mark(h,full=True,light=0):
    q=(q1 if light else q0).crop(BB); q=q if full else q.crop((0,0,q.width,int(q.height*.70))); q=q.resize((round(q.width*h*4/q.height),h*4),Image.LANCZOS); return outlined(q,max(3,round(h*4*.022))).resize((0,0)) if 0 else outlined(q,max(3,round(h*4*.022)))
def bar(W,H,k,light):
    """dark menu bar W x H css px drawn at k: mark, title, plain menu words"""
    o=page(W,H,k,glow=((.02,.5,.18,.9,.05,.20),(.98,.5,.2,.9,.62,.18))); d=ImageDraw.Draw(o); d.line((0,H*k-1,W*k,H*k-1),fill=(120,134,146,150),width=1)
    m=mark(int(H*.82),light=light); mh=int(H*.82*k); m=m.resize((round(m.width*mh/m.height),mh),Image.LANCZOS); x=int(12*k); y=int((H*k-mh)/2)
    if light:
        a=np.zeros((H*k,W*k)); yy,xx=np.mgrid[0:H*k,0:W*k]; cx=x+m.width*.5; cy=H*k*.45; r=np.hypot((xx-cx)/(H*k*.62),(yy-cy)/(H*k*.52)); al=np.exp(-r**3)*.85; c=haze(np.clip((xx-cx)/(H*k*1.25)+.5,0,1),np.full(xx.shape,.22)); o.alpha_composite(Image.fromarray(np.dstack([c,al*255]).clip(0,255).astype('uint8')))
    o.alpha_composite(m,(x,y)); t=Image.open(R+'title/title-v3-roman-steel_one-line.png').convert('RGBA'); t=t.crop(t.getchannel('A').point(lambda v:255*(v>90)).getbbox()); tw=int(min(190,W*.42)*k); t=t.resize((tw,round(t.height*tw/t.width)),Image.LANCZOS); o.alpha_composite(t,(x+m.width+int(8*k),int((H*k-t.height)/2)))
    return o,d
if __name__=='__main__':
    A,B=icon('eye',0),icon('light',1); W=1500; o=Image.new('RGBA',(W,1660),(14,18,20,255)); d=ImageDraw.Draw(o); col=(225,230,238); mut=(160,170,182)
    def nb(c,kind):
        q=Image.new('RGBA',(512,512),(0,0,0,0)); z=ImageDraw.Draw(q); z.rounded_rectangle((0,0,511,511),110,fill=c); w=(255,255,255,255)
        if kind==0: z.ellipse((130,130,382,382),outline=w,width=44)
        if kind==1: z.rounded_rectangle((110,160,402,352),30,outline=w,width=36); z.line((120,175,256,280,392,175),fill=w,width=36)
        if kind==2: z.polygon([(190,140),(390,256),(190,372)],fill=w)
        return q
    NB=[nb((52,120,246,255),0),nb((40,168,96,255),1),nb((226,84,60,255),2)]
    for i,(im,n,l) in enumerate(((A,'A. Green, prism eye',0),(B,'B. Frosted light, plain eye',1))):
        X=30+i*735; d.text((X,20),n,font=F('SemiBold',34),fill=col); r=rounded(im); z=r.resize((705,705),Image.LANCZOS); o.alpha_composite(z,(X,78)); d.text((X,806),'On a phone',font=F('Medium',23),fill=mut)
        row=[NB[0],r,NB[1],NB[2]]; [o.alpha_composite(q.resize((150,150),Image.LANCZOS),(X+j*184,846)) for j,q in enumerate(row)]
        d.text((X,1022),'Phone menu bar',font=F('Medium',23),fill=mut); p,_=bar(352,56,2,l); o.alpha_composite(p,(X,1062))
        d.text((X,1200),'Browser tab',font=F('Medium',23),fill=mut); tb=Image.new('RGBA',(520,64),(0,0,0,0)); td=ImageDraw.Draw(tb); td.rounded_rectangle((0,0,519,90),16,fill=(58,64,72,255)); s=tab(l,32); tb.alpha_composite(s,(20,16)); td.text((66,32),'Prism Chess',font=F('Medium',24),fill=(232,236,242),anchor='lm'); o.alpha_composite(tb,(X,1240))
    d.text((30,1344),'Computer menu bar',font=F('Medium',23),fill=mut)
    for i,l in enumerate((0,1)):
        p,q=bar(1440,72,1,l); 
        for j,w in enumerate(('Play','Puzzles','Pieces','Players')): q.text((520+j*130,36),w,font=F('Medium',17),fill=(214,220,230),anchor='lm')
        o.alpha_composite(p,(30,1384+i*100))
    o=o.crop((0,0,W,1590)).convert('RGB'); o.save(R+'title/dragon-logo-second-drawing.png',optimize=True); o.save('t.png')
