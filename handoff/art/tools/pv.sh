python3 -c "
from PIL import Image
import sys
o=Image.new('RGB',(1500,960));a=Image.open('/mnt/project-files/ludo-prism-chess/screens/$1.png');a.thumbnail((480,960));o.paste(a,(0,0))
b=Image.open('/mnt/project-files/ludo-prism-chess/screens/$2.png');b.thumbnail((1010,960));o.paste(b,(490,0));o.save('t.png')"
