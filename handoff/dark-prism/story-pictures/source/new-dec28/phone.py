# as tale.css draws it on a 390 wide phone: a 2:3 frame, picture covers it, dark from 48% down
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
def frame(src,out,name='',line='',v=(540,675,1.02)):
    W,H=780,1170;x,y,z=v
    q=Image.open(src).convert('RGB').resize((936,1170),Image.LANCZOS)
    cap=lambda t:max(-.5+.5/z,min(.5-.5/z,t)); tx,ty=cap(.5-x/1080)*W,cap(.5-y/1350)*H
    cw,ch=W/z,H/z;cx=468-tx;cy=585-ty
    q=q.crop((round(cx-cw/2),round(cy-ch/2),round(cx+cw/2),round(cy+ch/2))).resize((W,H),Image.LANCZOS)
    if line:
        a=np.zeros((H,W),float);p=(np.arange(H)/H-.48)/.52
        a[:]=np.interp(p,[0,.45,.78],[0,.733,.933])[:,None]
        q=Image.composite(Image.new('RGB',(W,H)),q,Image.fromarray((a*255).astype('uint8')))
        d=ImageDraw.Draw(q);import glob
        F=glob.glob('/usr/share/fonts/**/*Serif*.ttf',recursive=True)[0]
        d.text((W/2,820),name,font=ImageFont.truetype(F,28),fill=(214,170,90),anchor='mm');d.text((W/2,890),line,font=ImageFont.truetype(F,44),fill=(240,236,225),anchor='mm')
    q.resize((390,585),Image.LANCZOS).save(out)
if __name__=='__main__':
    import os;os.chdir('/home/user/w/new')
    frame('r-shield-back.png','p1.png','WARRIOR',"That's my shield!");frame('r-bridge-gone.png','p2.png','PRINCESS','The bridge is gone.');frame('r-dark.png','p3.png','WARRIOR','Stay behind me.')
    frame('d-king-eyes.png','p4.png');frame('d-king-eyes.png','p5.png',v=(440,420,1.45))
    c=Image.new('RGB',(1970,585))
    for i in range(5):c.paste(Image.open(f'p{i+1}.png'),(i*395,0))
    c.save('v.png')
