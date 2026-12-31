# marbleset.py : Marble, the set that replaces Stone and steel. White marble with a black outline, black marble with a silver one. 512 px (Juggernaut 1024 wide), same names as every other set.
import sys,os,glob,shutil,numpy as np
from PIL import Image
from scipy import ndimage as nd
R='/mnt/project-files/ludo-prism-chess/'; OUT=R+'set-7-marble/pieces/'; os.makedirs(OUT,exist_ok=True)
names={os.path.basename(f).split('_')[0]:os.path.basename(f).rsplit('_',1)[0] for f in glob.glob(R+'set-1-emerald/pieces/*.png')}
MAP={'W':'W2','Z':'Z2','TR':'TR2','A':'A3'}
for p in (sys.argv[1:] or [k for k in names if k!='Y']):
    for c in('white','black'):
        i=Image.open(f'/home/user/pc/statue_hi/{MAP.get(p,p)}_{c}.png').convert('RGBA'); i=i.crop(i.getchannel('A').point(lambda v:255*(v>90)).getbbox()); hf={'Q':.98,'N':.92,'R':.80,'P':.76,'X':.96,'B':.92}.get(p,1); W=1000 if p=='J' else 488
        a=np.asarray(i).astype(float).copy(); l=a[...,:3].mean(2,keepdims=True)/255
        if c=='white': a[...,:3]*=1+.13*np.clip((l-.4)/.4,0,1)
        else: a[...,:3]=np.where(l<.55,a[...,:3]*1.25+5,a[...,:3])
        i=Image.fromarray(a.clip(0,255).astype('uint8')); m=10; k=min((W-2*m)/i.width,(474-m)*hf/i.height); i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
        S=(1024 if p=='J' else 512,512); o=Image.new('RGBA',S,(0,0,0,0)); y=(512-i.height)//2 if p in 'JH' else 492-i.height; o.paste(i,((S[0]-i.width)//2,y)); A=np.asarray(o.getchannel('A'))/255.; d=nd.distance_transform_edt(A<.5)
        def ring(col,w): z=np.clip(w+.5-d,0,1); return Image.fromarray(np.dstack([np.ones((S[1],S[0],3))*np.array(col),z*255]).astype('uint8'))
        q=ring((8,11,15),7.) if c=='white' else ring((8,10,16),9.5)
        if c=='black': q.alpha_composite(ring((226,233,243),5.))
        q.alpha_composite(o); q.save(f'{OUT}{names[p]}_{c}.png',optimize=True)
print(len(os.listdir(OUT)))
