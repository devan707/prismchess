# logo.py : the menu-bar logo (approved carved letters + a small mark) in three versions, with the app icons. No prism in the knight or dragon mark; the wizard mark leaves his staff out.
import sys; from icons_app import *; from ui2 import F,icon
from dark import face,page,put,tint,INK,MUT
def mark(pc,tag,box,ol):
    """a bare head cut from the marble statue, black outline, clear background. box: share of the picture"""
    q=Image.open(f'/home/user/pc/statue_hi/{pc}_white.png').convert('RGBA'); q=q.crop(q.getchannel('A').getbbox()); w,h=q.size; q=q.crop((int(box[0]*w),int(box[1]*h),int(box[2]*w),int(box[3]*h))); k=760/max(q.size); q=q.resize((round(q.width*k),round(q.height*k)),Image.LANCZOS); a=np.asarray(q).astype(float).copy(); l=a[...,:3].mean(2,keepdims=True)/255; a[...,:3]*=1+.14*np.clip((l-.4)/.4,0,1); q=Image.fromarray(a.clip(0,255).astype('uint8'))
    if tag=='wizard':   # head only: drop the staff, brim and beard stay
        A=np.asarray(q.getchannel('A')).copy(); 
    o=Image.new('RGBA',(840,840),(0,0,0,0)); o.paste(q,((840-q.width)//2,(840-q.height)//2)); e=Image.new('RGBA',o.size,(5,8,12,255)); e.putalpha(o.getchannel('A').filter(ImageFilter.MaxFilter(ol)).filter(ImageFilter.GaussianBlur(1))); e.alpha_composite(o); e.save(R+f'title/mark-{tag}.png'); return e
