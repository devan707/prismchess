# python3 overview.py : all-scenes.jpg, every scene in story order
import os
from PIL import Image,ImageDraw,ImageFont
B=os.path.dirname(os.path.abspath(__file__))+'/../'
F='/mnt/project-files/prism-chess-1.3/quests/the-escape/source/fonts/cinzel-latin-700-normal.ttf'
R=[('The film',['begin-video-1-prisms','begin-video-2-day-and-night','begin-video-3-dragon','begin-video-4-gate','begin-video-5-trust']),
('The beginning',['begin-1-window','begin-3a-queen','begin-3b-princess','begin-3c-warrior','begin-3d-ride']),
('Look back: the princess',['look-room','begin-4-raven','begin-5a-hawk','begin-5b-hawk']),
('The Escape',['escape-princess-freed','escape-end-1','escape-end-2-hound']),
('The Road',['road-start','road-shield','road-wizard','road-end']),
('The campfire',['campfire-3-fire','campfire-4-closer','campfire-5-wall','campfire-6-embers','campfire-7-mountain']),
('The Gate',['gate-start','gate-gets-up','gate-end']),
('Look back: the king',['look-gate-1','look-gate-2','look-gate-3']),
('Dungeon Raid',['raid-start','raid-fall','raid-fall-still','raid-father','raid-end','castle-to-be-continued'])]
W,HH,G,L=300,375,12,46
im=Image.new('RGB',(6*(W+G)+G,len(R)*(HH+L+G)+G),(10,12,16));d=ImageDraw.Draw(im);f=ImageFont.truetype(F,26);y=G
for t,ns in R:
    d.text((G,y+6),t,font=f,fill=(214,200,170));y+=L
    for i,n in enumerate(ns): im.paste(Image.open(B+'for-the-game/'+n+'-720.webp').convert('RGB').resize((W,HH),3),(G+i*(W+G),y))
    y+=HH+G
im.save(B+'all-scenes.jpg',quality=86);print(im.size,sum(len(n) for _,n in R))
