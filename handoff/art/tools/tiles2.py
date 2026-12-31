# prism and crystal board squares (no credits)
from PIL import Image, ImageDraw, ImageFilter
from tiles import mix,h
S=1024;q=S//2
def make(name,k,c,cols,amt,ln):
    im=Image.new('RGB',(S,S),c);dr=ImageDraw.Draw(im)
    for tri,col in zip([[(0,0),(S,0),(q,q)],[(S,0),(S,S),(q,q)],[(S,S),(0,S),(q,q)],[(0,S),(0,0),(q,q)]],cols): dr.polygon(tri,fill=mix(c,h(col),amt))
    im=im.filter(ImageFilter.GaussianBlur(46 if name=='prism' else 0)); dr=ImageDraw.Draw(im)
    m=70; l=mix(c,ln,.35 if k=='dark' else .16); dr.rectangle([m,m,S-m,S-m],outline=l,width=9)
    for x,y in((m,m),(S-m,m),(m,S-m),(S-m,S-m)): dr.polygon([(x-34,y),(x,y-34),(x+34,y),(x,y+34)],fill=l)
    im.resize((256,256),Image.LANCZOS).save(f'tiles/{name}_{k}.png')
P=('#FF9E9E','#FFD27A','#8FE0B0','#8FB6FF')
make('prism','light',(251,249,245),P,.24,(120,110,160)); make('prism','dark',(116,112,160),('#C77BA8','#B89A78','#63A79A','#6E86D8'),.42,(255,255,255))
C=('#FFFFFF','#CFE4F5','#B9D6EE','#E6F2FB')
make('crystal','light',(228,240,249),C,.55,(70,110,160)); make('crystal','dark',(92,126,172),('#7FA3CC','#5F85B4','#4B6C9A','#6C93C0'),.7,(255,255,255))

make('stone','light',(112,128,136),('#8FA1AA','#74858D','#5E6E76','#7F9099'),.75,(20,28,32)); make('stone','dark',(26,34,39),('#2C3940','#1C262B','#131A1E','#232F35'),.8,(150,172,182))
