#!/bin/bash
# look.sh hash... -> downloads to /home/user/pc/in and makes contact sheet
mkdir -p /home/user/pc/in; cd /home/user/pc/in; L=()
for h in "$@"; do [ -s $h.webp ] || curl -sf -o $h.webp https://storage.googleapis.com/ludo-assets/$h.webp & done; wait
python3 -I - "$@" <<'P'
import sys
from PIL import Image,ImageDraw
hs=sys.argv[1:];n=len(hs);c=min(6,n);r=(n+c-1)//c
o=Image.new('RGB',(c*220,r*236),(200,205,215));d=ImageDraw.Draw(o)
import os
for i,h in enumerate(hs):
    if not os.path.exists(f"/home/user/pc/in/{h}.webp"): continue
    p=Image.open(f'/home/user/pc/in/{h}.webp').convert('RGBA');p.thumbnail((212,212));x,y=(i%c)*220,(i//c)*236
    o.paste(p,(x+4,y+4),p);d.text((x+4,y+220),f'{i} {h[:8]}',fill=(0,0,0))
o.save('/home/user/pc/look.png')
P
