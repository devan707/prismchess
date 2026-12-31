import sys
from PIL import Image
I=[Image.open('/root/work/join/%s.png'%x) for x in sys.argv[1:]];c=Image.new('RGB',(sum(i.width+6 for i in I),I[0].height));x=0
for i in I: c.paste(i,(x,0));x+=i.width+6
c.save('/root/work/join/m.png')
