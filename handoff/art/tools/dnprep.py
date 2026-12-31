# dnprep.py : the dragon knight drawing with its small eye replaced by a larger, slanted almond (gold = where the prism goes)
import numpy as np; from PIL import Image,ImageDraw; from scipy.interpolate import splprep,splev
R='/mnt/project-files/ludo-prism-chess/raw/'; K=4; q=Image.open(R+'DN_a.webp').convert('RGBA'); q=q.resize((q.width*K,q.height*K),Image.LANCZOS); d=ImageDraw.Draw(q); G=(0,60,42,255); IV=(255,246,226,255); GO=(201,160,72,255)
def cv(p,n=80): t,_=splprep(np.array(p,float).T,s=0,k=min(3,len(p)-1)); return [tuple(z) for z in np.array(splev(np.linspace(0,1,n),t)).T]
S=lambda p:[(x*K,y*K) for x,y in p]
def stroke(p,w0,w1,w2):
    c=cv(p,200)
    for i,(x,y) in enumerate(c): u=i/199; r=np.interp(u,[0,.5,1],[w0,w1,w2])/2*K; d.ellipse((x*K-r,y*K-r,x*K+r,y*K+r),fill=G)
# clean skin around the old eye
d.polygon(S(cv([(296,262),(293,238),(306,212),(334,197),(372,193),(392,204),(394,226),(376,246),(346,260),(318,264),(296,262)])),fill=IV)
top=[(303,247),(322,224),(350,211),(389,203)]; bot=[(389,203),(385,226),(367,243),(338,252),(303,247)]
E=S(cv(top)+cv(bot)); d.polygon(E,fill=GO)
stroke(top,5,8,8); stroke(bot,7,5.5,5); stroke([(292,232),(312,211),(345,197),(400,187)],3,10,4)
q.save(R+'DN_eye.png'); q.crop((180*K,30*K,570*K,520*K)).resize((780,980)).save('/home/user/pc/t.png')
# tidy the little slivers where the jaw meets the neck
a=np.asarray(q); A=a[...,3]>80; ys,xs=np.nonzero(A); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); s=(y1-y0)/(2080-140); m=lambda X,Y:((x0+(X-70)*s)/K,(y0+(Y-70)*s)/K)
stroke([m(858,756),m(850,795),m(832,832),m(790,866)],9,10,8); stroke([m(842,770),m(828,812),m(800,848)],7,9,7)
q.save(R+'DN_eye.png')
