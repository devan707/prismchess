import sys; from truesize import *
def brd(rows,theme,px=44,s='7'):
    S=px*3; o=Image.new('RGBA',(8*S,len(rows)*S))
    for r,(row,c) in enumerate(rows):
        x=0
        for k in range(8): o.alpha_composite(Image.open(f'{R}board-squares/{theme}_{"dark" if (k+r)%2 else "light"}.png').convert('RGBA').resize((S,S),Image.LANCZOS),(k*S,r*S))
        for p in row.split():
            if p!='.':
                f=glob.glob(f'{SETS[s]}/pieces/{p}_*_{c}.png') or glob.glob(f'{SETS[s]}/pieces/{p}_*.png'); w=2 if p=='J' else 1; i=Image.open(f[0]).convert('RGBA').resize((round(S*.94*w),round(S*.94)),Image.LANCZOS); o.alpha_composite(i,(x*S+round((S*w-i.width)/2),r*S+S-i.height-round(S*.02))); x+=w
            else: x+=1
    return o
G=[('R N B Q K B N R','black'),('P P P P . P P P','black'),('. . . . . . . .','black'),('. . . . P . . .','black'),('. . . . P . . .','white'),('. . . . . N . .','white'),('P P P P . P P P','white'),('R N B Q K B . R','white')]
V=[('L Z W E V TR A S','black'),('D X T M H G J','black'),('Y . . . . . . Y','black'),('D X T M H G J','white'),('L Z W E V TR A S','white')]
if __name__=='__main__':
    t=sys.argv[1]; a,b=brd(G,t),brd(V,t); o=Image.new('RGB',(a.width,a.height+b.height+40),(14,18,20)); o.paste(a,(0,0)); o.paste(b,(0,a.height+40)); o.save(R+'set-7-marble/all-pieces-on-the-board.png',optimize=True); o.save('t.png')
