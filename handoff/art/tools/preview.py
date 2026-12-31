from PIL import Image,ImageDraw,ImageFilter
import sys
R='/mnt/project-files/ludo-prism-chess/'; B=R+'buttons/'
def bar(im,x,y,w,pct,dark=False,fill=None):
    b='loading_bar_dark' if dark else 'loading_bar'; t=Image.open(B+b+'_track.png'); f=Image.open(B+(fill or b+'_fill')+'.png').convert('RGBA'); k=w/t.width; h=round(t.height*k*1.25); t=t.resize((w,h),Image.LANCZOS); f=f.resize((w,h),Image.LANCZOS)
    im.alpha_composite(t,(x,y)); m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle((0,0,int(w*pct),h),h//2,fill=255); g=Image.new('RGBA',(w,h),(0,0,0,0)); g.paste(f,(0,0),Image.composite(f.getchannel('A'),Image.new('L',(w,h),0),m)); im.alpha_composite(g,(x,y))
def comp(scr,title,kind,pct=.45,withbar=True,dark=None,fill=None):
    dk=('dark' in scr) if dark is None else dark
    im=Image.open(R+f'screens/{scr}.png').convert('RGBA'); W,H=im.size; tall=H>W
    t=Image.open(R+f'title/{title}_{"stacked" if tall else "one-line"}.png').convert('RGBA'); w=int(W*(.80 if tall else .56)); hmax=int(H*(.212 if tall else .20)); k=min(w/t.width,hmax/t.height); t=t.resize((round(t.width*k),round(t.height*k)),Image.LANCZOS)
    cy=int(H*(.122 if tall else .105)); x,y=(W-t.width)//2,cy-t.height//2; y=max(y,int(H*.02))
    # the prism's own glow falls on the title
    g=Image.new('RGBA',im.size,(210,255,240,0)); a=Image.new('L',im.size,0); a.paste(t.getchannel('A'),(x,y)); g.putalpha(a.filter(ImageFilter.GaussianBlur(W*.022)).point(lambda v:int(v*(.22 if dk else .45)))); im.alpha_composite(g); im.alpha_composite(t,(x,y))
    if withbar: w=int(W*(.70 if tall else .36)); bar(im,(W-w)//2,int(H*(.925 if tall else .938)),w,pct,dk,fill)
    return im.convert('RGB')
if __name__=='__main__':
    T=['title-1-cut-gem','title-2-soft-glass','title-3-board']; S=[comp('loading_tall',t,0) for t in T]
    o=Image.new('RGB',(3*1080+80,2160),(255,255,255))
    for i,s in enumerate(S): o.paste(s,(i*1120,0)); s.resize((720,1440),Image.LANCZOS).save(R+f'title/preview_loading_{i+1}.png',optimize=True)
    o=o.resize((o.width//2,o.height//2),Image.LANCZOS); o.save(R+'title/three-titles-on-the-loading-screen.png',optimize=True)
