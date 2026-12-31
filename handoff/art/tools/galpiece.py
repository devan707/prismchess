# galpiece.py <category> <grid image> name0 name1 name2 name3 ("-" skips one) : cuts a 2x2 grid and makes white and black versions in the Marble and the Emerald look, 512 px
import sys,os,subprocess,shutil,numpy as np
from PIL import Image
from scipy import ndimage as nd
R='/mnt/project-files/ludo-prism-chess/'; cat,src,*names=sys.argv[1:]; os.makedirs(R+'raw/gallery',exist_ok=True); tmp=f'/home/user/pc/in/gp{os.getpid()}_'
if len(names)>1 or 1:
    if src.endswith('.piece.png'): parts=[src]
    else: print(subprocess.run(['python3','/home/user/pc/split.py',src,tmp],capture_output=True,text=True).stdout.strip(),'parts'); parts=[f'{tmp}{i}.png' for i in range(4)]
import glass
glass.kind='statue'; glass.CUTX=1.5; glass.GRT=(.52,.68)
def ringed(i,c):
    i=i.crop(i.getchannel('A').point(lambda v:255*(v>90)).getbbox()); a=np.asarray(i).astype(float).copy(); l=a[...,:3].mean(2,keepdims=True)/255
    a[...,:3]=a[...,:3]*(1+.13*np.clip((l-.4)/.4,0,1)) if c=='white' else np.where(l<.55,a[...,:3]*1.25+5,a[...,:3]); i=Image.fromarray(a.clip(0,255).astype('uint8')); k=min(468/i.width,464/i.height); i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
    o=Image.new('RGBA',(512,512),(0,0,0,0)); o.paste(i,((512-i.width)//2,492-i.height)); d=nd.distance_transform_edt(np.asarray(o.getchannel('A'))/255.<.5)
    ring=lambda col,w:Image.fromarray(np.dstack([np.ones((512,512,3))*np.array(col),np.clip(w+.5-d,0,1)*255]).astype('uint8'))
    q=ring((8,11,15),7.) if c=='white' else ring((8,10,16),9.5)
    if c=='black': q.alpha_composite(ring((226,233,243),5.))
    q.alpha_composite(o); return q
for f,n in zip(parts,names):
    if n=='-': continue
    shutil.copy(f,R+f'raw/gallery/{n}.png'); m,e=R+f'gallery/{cat}/marble/',R+f'gallery/{cat}/emerald/'; os.makedirs(m,exist_ok=True); os.makedirs(e,exist_ok=True)
    subprocess.run(['python3','/home/user/pc/recolor.py',n,R+f'raw/gallery/{n}.png',e.rstrip('/')],check=True); glass.SRC[n]=f'gallery/{n}.png'
    for c in('white','black'): ringed(glass.make(n,c,2.),c).save(m+f'{n}_{c}.png',optimize=True)
    print(cat,n)
