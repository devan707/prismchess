import sys,os
from PIL import Image,ImageFilter
B='/mnt/project-files/prism-chess-1.3/dark-prism/story-pictures/'
src,name=sys.argv[1:];q=Image.open(src).convert('RGB')
for w,s in((1080,''),(720,'-720')):
    r=q.resize((w,w*5//4),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6,60,2));f=f'{B}for-the-game/{name}{s}.webp'
    r.save(f,quality=80,method=6);print(f,os.path.getsize(f))
    if w==1080:r.save(f'{B}previews/{name}.png')
