import os,shutil,sys; sys.path.insert(0,'/home/user/pc')
from PIL import Image,ImageDraw,ImageFont
import preview as p
G='/mnt/project-files/ludo-prism-chess/'; D=G+'loading-screen-final/'; O=G+'older-versions/loading-screen-frosted-chunky-letters/'
if not os.path.exists(O): shutil.copytree(D,O)
for t in('tall','wide'):
    for e in('png','webp'): shutil.copyfile(f'{G}screens/loading_wizard_{t}.{e}',f'{D}loading_{t}.{e}')
for a,b in(('stacked','title_stacked'),('one-line','title_one-line')):
    q=Image.open(f'{G}title/title-v3-roman-steel_{a}.png').convert('RGBA'); q.save(D+b+'.png',optimize=True); q.save(D+b+'.webp',quality=90,method=6)
q=Image.open(f'{G}title/title-v3-roman-steel_one-line.png').convert('RGBA'); q=q.crop(q.getchannel('A').getbbox()); k=640/q.width; q=q.resize((640,round(q.height*k)),Image.LANCZOS); q.save(D+'header_logo.png',optimize=True); q.save(D+'header_logo.webp',quality=92,method=6); print('header',q.size)
for z in(1024,512,192,64): shutil.copyfile(f'{G}screens/app_icon_carved_{z}.png',f'{D}app_icon_{z}.png'); shutil.copyfile(f'{G}screens/app_icon_wizard_{z}.png',f'{D}app_icon_wizard_option_{z}.png')
shutil.copyfile(G+'title/logo-mark-carved.png',D+'logo_mark.png'); shutil.copyfile(G+'title/logo-mark-wizard.png',D+'logo_mark_wizard_option.png')
K=dict(dark=True,fill='loading_bar_frost_fill'); A=p.comp('loading_wizard_tall','title-v3-roman-steel',0,**K); C=p.comp('loading_wizard_wide','title-v3-roman-steel',0,**K); C.save(G+'title/wizard-loading-wide.png',optimize=True)
W=1600; o=Image.new('RGB',(W,1500),(14,18,20)); o.paste(A.resize((750,1500),Image.LANCZOS),(0,0)); o.paste(C.resize((820,461),Image.LANCZOS),(780,0)); d=ImageDraw.Draw(o); f=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf',s)
for i,(t,n) in enumerate((('carved','Knight icon'),('wizard','Wizard icon'))):
    X=790+i*415; d.text((X,520),n,font=f(28),fill=(225,230,238)); b=Image.open(f'{G}title/logo-mark-{t}.png')
    for z,x,y in((370,X,570),(180,X,970),(96,X+210,970),(48,X+210,1090)): q=b.resize((z,z),Image.LANCZOS); o.paste(q,(x,y),q)
o=o.crop((0,0,W,1500)); o.save(G+'title/wizard-loading-screen-and-icons.png',optimize=True); o.save('/home/user/pc/t.png'); print(os.path.getsize(G+'title/wizard-loading-screen-and-icons.png')//1024)
