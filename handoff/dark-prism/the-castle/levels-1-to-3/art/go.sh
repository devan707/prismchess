timeout 40 node cut.mjs && python3 - <<'P'
from PIL import Image
im=Image.open('both.png');
for i,n in enumerate(('houndmaster','doorkeeper')): im.crop((i*440,0,i*440+440,440)).resize((240,240),Image.LANCZOS).save(f'../page/img/{n}.webp',quality=92); im.crop((i*440,0,i*440+440,440)).save(f'big-{n}.webp',quality=92)
bg=Image.new('RGB',(1000,560),'#4b5178'); bg.paste(im,(0,0),im)
x=0
for f in ('/root/work/castle/src/quests/frame/img/ske.webp','../page/img/houndmaster.webp','../page/img/doorkeeper.webp','/root/work/castle/src/quests/frame/img/hound.webp','/root/work/castle/src/quests/frame/img/bow.webp'):
    a=Image.open(f).convert('RGBA').resize((100,100),Image.LANCZOS); bg.paste(a,(20+x,450),a); a=a.resize((40,40),Image.LANCZOS); bg.paste(a,(600+x//2,480),a); x+=110
bg.save('look.png')
P
