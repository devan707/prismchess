import sys;from PIL import Image,ImageEnhance
C='/mnt/project-files/prism-chess-1.3/dark-prism/characters/full-size/';F='/home/claude/devan707/prismchess/src/quests/frame/img/'
o=[Image.open(F+'who-warrior.webp').convert('RGB')]
for f,x,y,w,b in (('captive',262,0,470,1.25),('sword',262,0,470,1.25)):
    i=Image.open(C+f'warrior-{f}.png').convert('RGB');print(i.size);i=i.crop((x,y,x+w,y+w*8//7)).resize((364,416),Image.LANCZOS)
    i=i.point([round(255*(v/255)**(1/b)) for v in range(256)]*3);i=ImageEnhance.Contrast(i).enhance(1.05);i.save(f'/home/user/w/art/who-{f}.png');o.append(i)
for n in ('princess','king'): o.append(Image.open(F+f'who-{n}.webp').convert('RGB'))
c=Image.new('RGB',(364*5+40,416+460),'#222')
for k,i in enumerate(o): c.paste(i,(k*374,0))
import os
def tile(n,x,night=True):
    t=Image.open(F+f'night-{n}.webp').convert('RGBA').resize((440,440));return t
for k,(p,n) in enumerate(((F+'big-war-sword.webp','dark'),('/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/big-war-sword-of-light.png','dark'))):
    t=tile(n,0);q=Image.open(p).convert('RGBA');t.alpha_composite(q);c.paste(t.convert('RGB'),(k*450,426))
for k,(p,n) in enumerate(((F+'war-sword.webp','dark'),(F+'war-sword.webp','light'),('/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/war-sword-of-light.png','dark'),('/mnt/project-files/prism-chess-1.3/dark-prism/hero-looks/pieces/war-sword-of-light.png','light'))):
    for s,y in ((132,430),(45,600)):
        t=tile(n,0).resize((s,s));q=Image.open(p).convert('RGBA').resize((s,s),Image.LANCZOS);t.alpha_composite(q);c.paste(t.convert('RGB'),(920+k*140,y))
c.save('/home/user/w/art/v.png')
