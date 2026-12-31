# pale lower bowstring over the princess (it is painted too dark to see). python3 string.py in.png out.png
import sys;from PIL import Image,ImageDraw,ImageFilter
a=Image.open(sys.argv[1]).convert('RGB');k=a.width/480;S=4
m=Image.new('L',(a.width*S,a.height*S),0);d=ImageDraw.Draw(m);d.line([(150*k*S,268*k*S),(327.5*k*S,601*k*S)],fill=255,width=max(1,int(1.05*k*S)))
m=m.resize(a.size,Image.LANCZOS).point(lambda v:int(v*.72))
a.paste(Image.new('RGB',a.size,(188,176,156)),(0,0),m);a.save(sys.argv[2])
