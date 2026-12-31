# truesize.py : contact sheet at real phone size. usage: truesize.py out.png css_px theme set[,set..] [IDs]
import sys,os,glob
from PIL import Image,ImageDraw
R='/mnt/project-files/ludo-prism-chess/'; SETS={os.path.basename(d).split('-')[1]:d for d in glob.glob(R+'set-*')}
IDS='K Q R B N P H G L A D X T M S J Z W E V TR Y'.split()
def cell(setd,p,c,dark,theme,px,dpr=3):
    S=px*dpr; w=2 if p=='J' else 1; o=Image.new('RGBA',(S*w,S))
    for i in range(w): o.paste(Image.open(f'{R}board-squares/{theme}_{"dark" if (dark+i)%2 else "light"}.png').convert('RGBA').resize((S,S),Image.LANCZOS),(i*S,0))
    f=glob.glob(f'{setd}/pieces/{p}_*_{c}.png') or glob.glob(f'{setd}/pieces/{p}_*.png'); i=Image.open(f[0]).convert('RGBA'); k=S*.94; i=i.resize((round(k*w),round(k)),Image.LANCZOS); o.alpha_composite(i,(round((S*w-i.width)/2),S-i.height-round(S*.02))); return o
def sheet(sets,px,theme,ids=IDS,dpr=3):
    W=sum(2 if p=='J' else 1 for p in ids)*px*dpr; o=Image.new('RGB',(W,len(sets)*(4*px*dpr+8)),(255,255,255)); y=0
    for s in sets:
        for c in('white','black'):
            for dk in(0,1):
                x=0
                for j,p in enumerate(ids): t=cell(SETS[s],p,c,dk,theme,px,dpr); o.paste(t,(x,y)); x+=t.width
                y+=px*dpr
        y+=8
    return o
if __name__=='__main__':
    out,px,theme,ss=sys.argv[1:5]; sheet(ss.split(','),int(px),theme,sys.argv[5:] or IDS).save(out)
