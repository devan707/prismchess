python3 - <<'P'
from PIL import Image
R='/mnt/project-files/ludo-prism-chess/title/'
o=Image.new('RGB',(1560,1150),(11,61,46)); o.paste((250,240,246),(780,0,1560,1150)); y=0
for n in('title-1-cut-gem','title-2-soft-glass','title-3-board'):
    a=Image.open(R+n+'_stacked.png'); a.thumbnail((500,370)); b=Image.open(R+n+'_one-line.png'); b.thumbnail((250,300))
    for x in(0,780): o.paste(a,(x+10,y+8),a); o.paste(b,(x+520,y+100),b)
    y+=382
o.save('t.png')
P
