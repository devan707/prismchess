# finish.py raw.png outdir : raw is 16:10. Cover = its top 1200 x 630 part, no letters. Sharing picture = all of it, with the title.
import sys,subprocess
from PIL import Image,ImageFilter
import numpy as np
raw,out=sys.argv[1:3]; a=Image.open(raw).convert('RGB'); w,h=a.size; k=w/1200
a.crop((0,0,w,round(630*k))).save('/tmp/c.png'); subprocess.run([sys.executable,'post.py','/tmp/c.png','/tmp/cp.png'],check=True); subprocess.run([sys.executable,'post.py',raw,'/tmp/sp.png'],check=True)
Image.open('/tmp/cp.png').save(out+'/clean.png')
s=Image.open('/tmp/sp.png').convert('RGBA'); t=Image.open('title/line.png'); tw=int(w*.74); t=t.resize((tw,round(t.height*tw/t.width)),Image.LANCZOS)
c=np.asarray(s).astype(float); y=np.arange(h)/h; f=1-.72*np.clip((y-.80)/.12,0,1)**1.3; c[...,:3]*=f[:,None,None]; s=Image.fromarray(c.astype('uint8'))
x=(w-tw)//2; yy=int(h*.905-t.height/2); sh=Image.new('RGBA',s.size,(0,0,0,0)); sh.paste((0,0,0,255),(x,yy+int(5*k)),t.getchannel('A')); s.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9*k)))
g=Image.new('RGBA',s.size,(0,0,0,0)); g.paste((255,176,84,46),(x,yy),t.getchannel('A')); s.alpha_composite(g.filter(ImageFilter.GaussianBlur(26*k)))
s.alpha_composite(t,(x,yy)); s.convert('RGB').save(out+'/title.png')
