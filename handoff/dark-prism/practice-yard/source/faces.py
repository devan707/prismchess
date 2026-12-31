# The four faces beside the lines in the practice yard, head and shoulders, cut from the painted portraits. python3 faces.py OUTDIR
import sys;from PIL import Image,ImageEnhance
P='/mnt/project-files/prism-chess-1.3/dark-prism/'
S=P+'story-pictures/for-the-game/portrait-';C=P+'characters/full-size/'
# picture, left, top, width (the height is width*8/7), how much lighter
F={'princess':(S+'princess.webp',185,100,470,1.3),'king':(S+'king.webp',268,8,466,1.2),'brother':(S+'brother.webp',275,36,450,1.3),'warrior':(C+'warrior-armed.png',245,0,540,1.12)}
for n,(f,x,y,w,b) in F.items():
    i=Image.open(f).convert('RGB').crop((x,y,x+w,y+w*8//7)).resize((364,416),Image.LANCZOS)
    i=i.point([round(255*(v/255)**(1/b)) for v in range(256)]*3);ImageEnhance.Contrast(i).enhance(1.05).save(f'{sys.argv[1]}/who-{n}.webp',quality=82,method=6)
