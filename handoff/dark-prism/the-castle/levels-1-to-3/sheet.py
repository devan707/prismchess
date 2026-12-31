import sys
from PIL import Image
n=sys.argv[2:];W,H=390,844;c=4;r=-(-len(n)//c);bg=Image.new('RGB',(W*c+10*(c-1),(H+10)*r),'#777')
for i,x in enumerate(n): bg.paste(Image.open(x).convert('RGB').resize((W,H)),((i%c)*(W+10),(i//c)*(H+10)))
bg.save(sys.argv[1])
