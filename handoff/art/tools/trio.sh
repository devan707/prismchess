cd /home/user/pc; ids="$*"; for k in prism crystal glass; do python3 glass.py $k $ids & done; wait
for k in prism crystal glass; do python3 board.py $k b_$k.png $ids; done
python3 -c "
from PIL import Image
a=[Image.open(f'b_{k}.png') for k in('prism','crystal','glass')];o=Image.new('RGB',(sum(i.width for i in a)+20,max(i.height for i in a)));x=0
for i in a:o.paste(i,(x,0));x+=i.width+10
o.save('t.png')"
