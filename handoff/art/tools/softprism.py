# softprism.py : Prism and Deep prism sets, version 3: hazy pastel in frosted glass and soft light in steel, no bands. Same file names and sizes as every set.
import sys,os,glob,shutil,numpy as np
from PIL import Image
from scipy import ndimage as nd
import glass
R='/mnt/project-files/ludo-prism-chess/'; MAP={'W':'W2','Z':'Z2','TR':'TR2','A':'A3'}
for s,k in(('set-2-prism','prism'),('set-5-deep-prism','deep')):
    P=R+s+'/pieces/'; O=R+'older-versions/pieces-with-color-bands/'+s+'/'
    if not os.path.exists(O): shutil.copytree(P,O)
    glass.kind=k; names={os.path.basename(f).split('_')[0]:os.path.basename(f).rsplit('_',1)[0] for f in glob.glob(P+'*_white.png')}
    for p in (sys.argv[1:] or names):
        for c in('white','black'):
            i=glass.make(MAP.get(p,p),c,2.); i=i.crop(i.getchannel('A').point(lambda v:255*(v>90)).getbbox()); hf={'Q':.98,'N':.92,'R':.80,'P':.76,'X':.96,'B':.92}.get(p,1); W=1000 if p=='J' else 488; m=8; q=min((W-2*m)/i.width,(476-m)*hf/i.height); i=i.resize((round(i.width*q),round(i.height*q)),Image.LANCZOS)
            S=(1024 if p=='J' else 512,512); o=Image.new('RGBA',S,(0,0,0,0)); y=(512-i.height)//2 if p in 'JH' else 494-i.height; o.paste(i,((S[0]-i.width)//2,y)); A=np.asarray(o.getchannel('A'))/255.; d=nd.distance_transform_edt(A<.5)
            ring=lambda col,w:Image.fromarray(np.dstack([np.ones((S[1],S[0],3))*np.array(col),np.clip(w+.5-d,0,1)*255]).astype('uint8'))
            b=ring((8,11,15),4.) if c=='white' else ring((9,11,17),7.5)
            if c=='black': b.alpha_composite(ring((222,229,240),3.5))
            b.alpha_composite(o); b.save(P+f'{names[p]}_{c}.png',optimize=True)
    print(s,len(os.listdir(P)))
