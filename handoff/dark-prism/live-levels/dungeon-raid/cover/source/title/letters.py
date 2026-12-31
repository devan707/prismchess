# DUNGEON RAID in the game's carved Roman steel: new letters drawn to match roman.py
import sys; sys.path.insert(0,'/mnt/project-files/ludo-prism-chess/tools'); import types,numpy as np
from PIL import Image
sc=types.ModuleType('scene'); 
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
sc.ss=ss; sys.modules['scene']=sc; lg=types.ModuleType('logo')
def crop(im,pad=0): b=im.getchannel('A').getbbox(); return im.crop((b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad))
def line(A,B,gap):
    w=A.width+B.width; o=Image.new('RGBA',(w+gap,max(A.height,B.height)),(0,0,0,0)); a,b=A.getchannel('A').getbbox(),B.getchannel('A').getbbox(); o.alpha_composite(A,(0,0)); o.alpha_composite(B.crop((b[0],0,b[2],B.height)),(a[2]+gap,0)); return o
lg.crop=crop; lg.line=line; sys.modules['logo']=lg
import roman as r
from roman import *
def topstem(x,w,s=9,b=66,sl=None,sr=None):
    sl=s if sl is None else sl; sr=s if sr is None else sr
    return [(x-sl,0),(x+w+sr,0),(x+w+sr,3.4)]+bz((x+w+sr,3.4),(x+w,4.5),(x+w,15))+[(x+w,b),(x,b)]+bz((x,15),(x,4.5),(x-sl,3.4))
r.G.update({
'D':(92,[stem(9,22,sr=0),bowl(42,0,100,47,24,8.5)],[]),
'O':(98,[ell(49,50,47,51.5,-90,270,120,2.05)+ell(49,50,24,43,270,-90,120,2.05)],[]),
'U':(88,[topstem(12,22,b=64),topstem(68,9,8,b=64),ell(44.5,60,32.5,41.5,0,180,60)+ell(51,60,17,32,180,0,60)],[]),
'N':(104,[stem(13,9.5,8,sr=4,sl=9),topstem(83,9.5,9,b=100,sl=9,sr=9),[(4,0),(32,0),(92.5,78),(92.5,104),(86,104),(13,12)]],[]),
'G':(104,[stroke([(83,24),(71,10),(52,5),(30,12),(14,33),(11.8,50),(14,67),(30,88),(51,95),(68,92),(80,86)],[8,9,10,14,21,23.5,21,14,10,9,9]),[(81,1),(87,1),(87,32),(83,32),(71,12)],[(58,53),(97,53),(97,56.4)]+bz((97,56.4),(89,57.5),(89,66))+[(89,90),(78,93),(67,95)]+bz((67,66),(67,57.5),(58,56.4))],[]),
'A':(102,[[(41,-3),(57,-3),(91,91)]+bz((91,91),(94,96),(101,96.6))+[(101,100),(60,100),(60,96.6)]+bz((60,96.6),(69,96),(67.5,91)),[(41,-3),(50,8),(22,91)]+bz((22,91),(21,96),(31,96.6))+[(31,100),(1,100),(1,96.6)]+bz((1,96.6),(9,96),(12.5,89)),[(24,61),(66,61),(69,69.5),(21,69.5)]],[]),
})
if __name__=='__main__':
    A=lg.crop(word('DUNGEON',gap=11),2); B=lg.crop(word('RAID',gap=17),2); 
    A.save('dungeon.png'); B.save('raid.png'); print(A.size,B.size)
    l=lg.crop(lg.line(word('DUNGEON',gap=11),word('RAID',gap=17),125),4); l.save('line.png'); print(l.size)
    bg=Image.new('RGB',(l.width+80,l.height+80),(30,36,40)); bg.paste(l,(40,40),l); bg.resize((1500,int(1500*bg.height/bg.width))).save('t.png')
