import v4,sys
from scene import TALL,WIDE
from PIL import Image,ImageDraw
import preview as p
R=v4.R
def mk(): 
    v4.save(v4.scene4(1080,2160,1,TALL,'statue'),'loading_carved_tall'); v4.save(v4.scene4(1920,1080,0,WIDE,'statue'),'loading_carved_wide')
if 'nomk' not in sys.argv: mk()
K=dict(dark=True,fill='loading_bar_frost_fill'); A=p.comp('loading_frost_tall','title-v2-bright-steel',0,**K); B=p.comp('loading_carved_tall','title-v3-roman-steel',0,**K); h,w=1500,750
o=Image.new('RGB',(w*2+30,h),(255,255,255)); o.paste(A.resize((w,h),Image.LANCZOS),(0,0)); o.paste(B.resize((w,h),Image.LANCZOS),(w+30,0)); o.save(R+'title/carved-version-beside-current.png',optimize=True)
C=p.comp('loading_carved_wide','title-v3-roman-steel',0,**K); C.save(R+'title/carved-version-wide.png',optimize=True); q=Image.new('RGB',(1930,1500)); q.paste(o,(0,0)); q.paste(B.resize((390,780),Image.LANCZOS),(1535,0)); q.paste(C.resize((390,219),Image.LANCZOS),(1535,800)); q.save('t.png')
