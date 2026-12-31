# fingers.py : tidies the four fingertips of the redrawn wizard's open hand (hero_R1). The palm, thumb, wrist, sleeve and arm stay exactly as drawn.
import sys,numpy as np; from PIL import Image,ImageDraw; from scipy.interpolate import splprep,splev
R='/mnt/project-files/ludo-prism-chess/raw/'; K=4; q=Image.open(R+'hero_R1.webp').convert('RGBA'); W,H=q.size; q=q.resize((W*K,H*K),Image.LANCZOS); G=(0,60,42,255); IV=(252,242,218,255); SHD=(226,216,186,255)
a=np.asarray(q).copy(); yy,xx=np.mgrid[0:H*K,0:W*K]/K
rob=(xx<546)&(yy>374)
cutm=(xx>556.5)&(yy>300)&(yy<379)&~rob; cutm|=(xx>551)&(xx<=556.5)&(yy>338)&(yy<350); a[cutm]=0; q=Image.fromarray(a); d=ImageDraw.Draw(q)
def cap(p,ws,c,g=0):
    t,_=splprep(np.array(p,float).T,s=0,k=min(3,len(p)-1)); x,y=splev(np.linspace(0,1,300),t); r=np.interp(np.linspace(0,1,300),np.linspace(0,1,len(ws)),ws)/2+g
    for X,Y,z in zip(x,y,r): d.ellipse(((X-z)*K,(Y-z)*K,(X+z)*K,(Y+z)*K),fill=c)
O=4.6
F=[([(566,366),(580,359),(590,349),(593,339)],[8,7.6,7.2,6]),
   ([(562,364),(576,355),(584,341),(583,326)],[9,8.6,8.2,6.8]),
   ([(558,361),(570,350),(575,336),(572,320)],[9.5,9,8.6,7]),
   ([(551,358),(560,348),(563.5,336),(560.5,324)],[12,9.8,8.8,7])]
# back of the hand: one smooth underside
for p,w in F: cap(p,w,G,O)
cap([(540,372),(552,368),(562,364),(572,361)],[10,11,10,8],G,O)
for p,w in F[:3]: cap(p,w,G,2.4); cap(p,w,IV)
cap(F[3][0],F[3][1],G,2.4)
# palm heel over the finger roots, then the first finger joined to it
pl=[(529,366),(540,362),(551,357),(558,353)]; 
d.polygon([(x*K,y*K) for x,y in[(527,356),(540,355.5),(553,355.2),(558,351),(563,357),(562,364),(556,369),(546,372.5),(534,376),(527,378)]],fill=IV); cap(F[3][0],F[3][1],IV)
d.polygon([(x*K,y*K) for x,y in[(543,343),(549,347.5),(553.5,349.5),(556,352),(553,357),(543,355),(535,353)]],fill=IV); cap([(541,341.5),(547,345.5),(551.5,347.6),(554.2,346.2),(556.6,342)],[3.4,3.6,4.2,4.0,3.4],G); cap([(520,358.6),(533,353.4),(545,354.6),(552,357.4)],[1.2,2.2,2.0,.8],G)
o=q.crop((490*K,290*K,610*K,400*K)); q.save(R+'hero_R1f.png'); b=Image.new('RGB',o.size,(200,204,214)); b.paste(o,(0,0),o); b.resize((1200,1100),Image.LANCZOS).save('/home/user/pc/t.png')
