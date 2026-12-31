# covers.py : game covers. Pieces sit inside the part every page shows, wings and tall shapes go at the back, and the bottom stays dark and calm for the title.
import sys; sys.path.insert(0,'/home/user/pc')
from ui2 import *; from v2 import facets; from scene import piece
L=Image.LANCZOS
def cover(W,H,pcs,seed,floor,calm,edge=0):
    """pcs back to front: (piece, side, center x, base y, height) as fractions of the picture"""
    y,x=np.mgrid[0:H,0:W].astype(float); im=facets(W,H,7,seed,10,44,(.52,.86,.80)); n=cloud(H,W,W*.22,seed); u=x/W; a=np.exp(-((x-W*.5)/(W*.46))**2)*np.exp(-np.maximum(y/H-.15,0)*1.0)*.66; hz=haze(np.clip((u-.12)/.76+.06*n,0,1),np.full((H,W),.36)); im=im*(1-a[...,None]*.8)+hz*a[...,None]*.86
    fl=ss(floor-.01,floor+.02,y/H); g=(y/H-floor)/(1-floor); chk=((np.floor((x-W/2)/(1+g*1.3)/(W*.075))).astype(int)+(g>.0)+np.floor(np.sqrt(np.clip(g,0,1))*3.2).astype(int))%2
    im=im*(1-fl[...,None]*.60)+np.where(chk[...,None]<1,np.array([84,94,104.]),np.array([20,25,31.]))*(fl*.50)[...,None]
    dk=ss(calm-.05,calm+.12,y/H)*.80; im=im*(1-dk[...,None])+np.array([9,14,19.])*dk[...,None]
    o=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA')
    for i,(p,c,cx,by,z) in enumerate(pcs):
        q=piece('statue',p,c); q=q.crop(q.getchannel('A').getbbox()); k=z*H/q.height; q=q.resize((round(q.width*k),round(q.height*k)),L); X,Y=int(cx*W-q.width/2),int(by*H-q.height)
        sh=Image.new('L',o.size,0); ImageDraw.Draw(sh).ellipse((cx*W-q.width*.42,by*H-H*.03,cx*W+q.width*.42,by*H+H*.025),fill=150); o.alpha_composite(Image.merge('RGBA',(Image.new('L',o.size,4),)*3+(sh.filter(ImageFilter.GaussianBlur(H*.016)),)))
        if i:   # a soft shadow on whatever stands behind, so front and back read apart
            m=Image.new('L',o.size,0); m.paste(q.getchannel('A'),(X,Y)); m=m.filter(ImageFilter.GaussianBlur(H*.02)).point(lambda v:int(v*.62)); o.alpha_composite(Image.merge('RGBA',(Image.new('L',o.size,5),)*3+(m,)))
        if c=='black': b=Image.new('RGBA',(q.width+12,q.height+12),(0,0,0,0)); b.paste(q,(6,6)); e=Image.new('RGBA',b.size,(190,200,214,255)); e.putalpha(b.getchannel('A').filter(ImageFilter.MaxFilter(7))); o.alpha_composite(e,(X-6,Y-6))
        o.alpha_composite(q,(X,Y)) if X>=0 and Y>=0 else o.paste(q,(X,Y),q)
    o=o.convert('RGB')
    if edge: ImageDraw.Draw(o).rectangle((0,0,W-1,H-1),outline=(150,158,170),width=max(1,W//300))
    return o
w='white'
b='black'
TIP=.715
C={'menagerie':([('D',w,.565,.695,.55),('A3',w,.130,.715,.315),('W2',w,.390,.735,.44),('G',w,.820,.735,.42)],5),
 'grand-menagerie':([('D',w,.565,.695,.55),('TR2',w,.132,.715,.325),('W2',w,.390,.735,.44),('M',w,.815,.735,.45)],12),
 'classic':([('Q',w,.50,.705,.54),('N',w,.265,.735,.47),('R',w,.745,.735,.44)],12),
 'mini':([('R',w,.30,.715,.36),('N',w,.70,.715,.40),('K',w,.50,.735,.55)],16),
 'knights':([('N',w,.23,.710,.42),('N',b,.77,.710,.42),('N',w,.50,.735,.55)],20),
 'castle-siege':([('R',w,.555,.700,.54),('TR2',w,.215,.735,.44),('M',w,.840,.735,.42)],24),
 'house-of-mirrors':([('Q',w,.35,.730,.56),('Q',b,.65,.730,.56)],28),
 'lone-king':([('P',w,.12,.700,.32),('P',w,.88,.700,.32),('P',w,.285,.715,.35),('P',w,.715,.715,.35),('K',w,.50,.735,.56)],32)}
WIDE={'menagerie':([('D',w,.555,.93,.86),('A3',w,.132,.94,.50),('W2',w,.375,.97,.70),('G',w,.800,.97,.66)],5),
 'classic':([('Q',w,.50,.94,.86),('N',w,.265,.97,.74),('R',w,.735,.97,.70)],12)}
def crop(i,ar): W,H=i.size; h=W/ar; return i.crop((0,round((H-h)/2),W,round((H+h)/2)))
if __name__=='__main__':
    o=Image.new('RGB',(1260,1900),(14,20,25))
    for j,(n,(p,s)) in enumerate(C.items()):
        x,y=(j%2)*630,(j//2)*380; i=cover(1200,900,p,s,.60,.755); i.save(f'cover_{n}.png'); o.paste(i.resize((432,324),L),(x,y)); o.paste(i.resize((160,120),L),(x+445,y)); o.paste(crop(i,432/243).resize((180,101),L),(x+445,y+140))
    for j,(n,(p,s)) in enumerate(WIDE.items()): i=cover(1200,494,p,s,.80,2.); i.save(f'cover_{n}-wide.png'); o.paste(i.resize((475,195),L),(j*630,1530))
    o.save('t.png')
