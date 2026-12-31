# The hero without his armor, for The Escape and The Road: hero (before he has his sword) and hero-sword, 132 and 440 (big-).
# Same tools as dark-prism/yard/source/pieces.py (king, brother). python3 -I hero.py OUT
import numpy as np, sys; from PIL import Image, ImageDraw; from scipy import ndimage as nd
K=2; S=512*K; OUT=sys.argv[1]
def curve(pts,closed=True,n=14):
    P=[p[:2] for p in pts]; C=[len(p)>2 for p in pts]; N=len(P); o=[]
    for i in range(N if closed else N-1):
        p1,p2=np.array(P[i],float),np.array(P[(i+1)%N],float); p0=np.array(P[i-1],float) if (closed or i>0) and not C[i] else p1*2-p2; p3=np.array(P[(i+2)%N],float) if (closed or i<N-2) and not C[(i+1)%N] else p2*2-p1
        m1=(p2-p0)/2 if not C[i] else (p2-p1); m2=(p3-p1)/2 if not C[(i+1)%N] else (p2-p1)
        for t in np.linspace(0,1,n,endpoint=False): o.append(tuple((2*t**3-3*t*t+1)*p1+(t**3-2*t*t+t)*m1+(-2*t**3+3*t*t)*p2+(t**3-t*t)*m2))
    return o if closed else o+[tuple(P[-1])]
def mask(poly): im=Image.new('L',(S,S),0); ImageDraw.Draw(im).polygon([(x*K,y*K) for x,y in poly],fill=255); return np.asarray(im)>127
def disc(x,y,r): im=Image.new('L',(S,S),0); ImageDraw.Draw(im).ellipse([(x-r)*K,(y-r)*K,(x+r)*K,(y+r)*K],fill=255); return np.asarray(im)>127
def pen(pts,w):
    q=np.array(curve(pts,False)); im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); L=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=np.linspace(0,L[-1],int(L[-1]*1.5)+2); X=np.interp(t,L,q[:,0]); Y=np.interp(t,L,q[:,1]); w=list(w) if hasattr(w,'__len__') else [w,w]; W=np.interp(t/L[-1],np.linspace(0,1,len(w)),w)/2
    for x,y,r in zip(X,Y,W): d.ellipse([(x-r)*K,(y-r)*K,(x+r)*K,(y+r)*K],fill=255)
    return np.asarray(im)>127
flip=lambda pts:[(512-p[0],*p[1:]) for p in pts]
both=lambda pts,w:[(pts,w),(flip(pts),w)]
sym=lambda pts:pts+[(512-p[0],*p[1:]) for p in pts[::-1] if p[0]!=256]   # the left half, top to bottom, and its mirror
WHITE=(.985,.985,.99); GOLD=(1,.80,.38); ICE=(.80,.93,1.0); STEEL=(.86,.92,.98); LEATHER=(.52,.33,.19); HAIR=(.50,.52,.57); FUR=(.80,.80,.82); ROBE=(.90,.95,.92); WOOD=(.66,.44,.26)
def foot(add): add(mask([(150,456),(156,428),(356,428),(362,456)])); add(mask(curve([(126,458,1),(386,458,1),(390,502,1),(122,502,1)])))
BEARD=(.50,.44,.41); LINEN=(.97,.92,.83); IRON=(.70,.76,.83)
def hero(small):
    """The hero without his armor, from his painted portrait: huge, bearded, hair tied back, torn shirt, one shoulder plate left."""
    st=15 if small else 11; A=[]; add=lambda m,lines=(),tint=WHITE:A.append((m,lines,tint))
    # the knot his hair is tied in, behind his head
    add(mask(curve([(322,176),(352,170),(376,186),(384,214),(374,244),(392,262,1),(360,264),(334,246)])),[] if small else [([(346,186),(362,206),(362,236)],st*.55)],BEARD)
    # neck and bare chest, seen through the torn collar
    add(mask(curve([(200,250),(312,250),(322,300),(372,330),(300,424,1),(212,424,1),(140,330),(190,300)])),[([(256,372),(256,412)],st*.6)] if not small else ())
    # the shirt: wide shoulders, ragged sleeve and collar, a tear
    left=[(206,292,1),(180,290),(130,302),(84,338),(64,394),(58,430,1),(84,420,1),(96,440,1),(116,424,1),(126,446,1)]
    collar=[(206,292,1),(214,330,1),(226,336,1),(228,366,1),(243,374,1),(256,404,1),(270,372,1),(283,366,1),(286,336,1),(298,330,1),(306,292,1)]
    add(mask(curve(left+[(386,446,1),(396,424,1),(416,440,1),(428,420,1),(454,430,1),(446,398),(424,348),(376,316),(326,300)]+collar[::-1][:-1],n=8)),
        [([(132,372),(140,400),(130,436)],st*.7)]+([] if small else [([(176,392,1),(190,384,1),(198,398,1),(186,410,1),(176,392,1)],st*.6),([(204,350),(210,384),(206,412)],st*.42),([(312,356),(306,392)],st*.42)]),LINEN)
    # the one plate he has left, three bands over his left shoulder
    for y0,p in ((0,[(352,372,1),(400,372),(452,388),(470,428,1),(440,438,1),(396,424),(350,420,1)]),(1,[(344,336,1),(396,332),(446,356),(462,398,1),(430,398,1),(392,386),(342,386,1)]),(2,[(326,296,1),(372,288),(424,308),(450,358,1),(420,358,1),(382,346),(332,352,1)])):
        add(mask(curve(p)),(),IRON)
    if not small:
        for x,y in ((352,322),(416,330),(438,380)): add(disc(x,y,6),(),GOLD)
    # ears, then the face: broad, heavy brows, a nose that has been broken
    add(disc(178,190,17)|disc(334,190,17))
    add(mask(curve(sym([(256,76),(204,86),(180,136),(182,200),(200,250),(230,286),(256,292)]))),
        [([(196,168),(220,164),(245,177)],st*1.15),([(316,168),(292,164),(267,177)],st*1.15),([(251,178),(246,198),(254,206),(243,222),(256,229),(272,222)],st*.62)]+both([(224,189),(226,193)],st*1.2)+both([(208,188),(224,182),(241,190)],st*.55)+([] if small else [([(300,204),(314,226)],st*.5),([(236,146),(256,142),(276,146)],st*.4)]))
    # short thick beard along the jaw, and the moustache into it
    add(mask(curve(sym([(256,250),(232,240),(210,238),(196,216),(178,184,1),(168,216),(174,264),(202,310),(234,332),(256,336)]))),[([(238,275),(256,269),(274,275)],st*.95)]+([] if small else both([(200,250),(212,280),(226,300)],st*.5)+both([(238,292),(244,310)],st*.5)),BEARD)
    add(mask(curve(sym([(256,238),(238,232),(216,246),(206,262,1),(232,264),(256,256)]))),(),BEARD)
    # dark hair pulled straight back
    add(mask(curve([(256,44),(208,50),(174,84),(166,130),(172,178,1),(188,150),(196,122),(222,104),(244,100),(252,134,1),(268,101),(292,104),(316,122),(324,150),(340,178,1),(346,130),(338,84),(304,50)])),
        [([(226,58),(204,78),(192,108)],st*.55),([(256,54),(254,90)],st*.5),([(286,58),(308,78),(320,108)],st*.55)] if not small else [([(232,60),(208,82),(196,108)],st*.5),([(280,60),(304,82),(316,108)],st*.5)],BEARD)
    foot(add); return A,st
def paint(A,st,small,outer,crop=True):
    C=np.zeros((S,S,3)); Al=np.zeros((S,S),bool); ink=np.array([.03,.043,.058]); rng=np.random.default_rng(11)
    q=nd.zoom(rng.normal(0,1,(8,8)),S/8,order=3)[:S,:S]+.45*nd.zoom(rng.normal(0,1,(22,22)),S/22,order=3)[:S,:S]; vein=nd.gaussian_filter(np.exp(-(q/.016)**2),1)
    for m,lines,tint in A:
        o=nd.distance_transform_edt(~m)<=st*K*.5; inn=nd.distance_transform_edt(m); r=(20 if not small else 24)*K
        h=nd.gaussian_filter(np.sqrt(np.clip(1-(1-np.clip(inn/r,0,1))**2,0,1)),2.2*K); gy,gx=np.gradient(h*r); lit=gx*.55+gy*.80; v=.93+.30*np.clip(lit,-1,.30)-.12*(1-h)
        col=np.clip(v-(vein*.30 if tint in (WHITE,ROBE) else 0),.42,1)[...,None]*np.array(tint); C[o]=ink; C[m]=col[m]; Al|=o|m
        for pts,w in lines: l=pen(pts,w)&m; C[l]=ink
    a=nd.distance_transform_edt(~Al)<=outer*K; C[~Al]=ink
    return Image.fromarray((np.dstack([C.clip(0,1),a])*255).round().astype('uint8'))
def sword():
    """The Warrior's sword (quests/warrior-symbols), so both carry the same kind for practice."""
    z=4; im=Image.new('RGBA',(180*z,420*z)); d=ImageDraw.Draw(im); X=90; Y=262; P=lambda pts:[((X+x)*z,(Y+y)*z) for x,y in pts]
    def shape(pts,col,w=11): d.polygon(P(pts),fill=(11,11,15,255)); d.line(P(pts+pts[:1]),fill=(11,11,15,255),width=w*z,joint='curve'); [d.ellipse([(X+x-w/2)*z,(Y+y-w/2)*z,(X+x+w/2)*z,(Y+y+w/2)*z],fill=(11,11,15,255)) for x,y in pts]; d.polygon(P(pts),fill=col)
    shape([(-23,40),(-23,-196),(0,-236),(23,-196),(23,40)],(236,242,247,255)); d.polygon(P([(1,40),(1,-226),(18,-194),(18,40)]),fill=(160,177,191,255))
    shape([(-13,64),(13,64),(13,116),(-13,116)],(140,88,48,255)); shape([(-66,36),(66,36),(72,49),(66,62),(-66,62),(-72,49)],(238,187,85,255)); d.polygon(P([(-62,40),(60,40),(62,46),(-64,46)]),fill=(255,226,150,255))
    for r,c in ((24,(11,11,15,255)),(17,(238,187,85,255))): d.ellipse([(X-r)*z,(Y+130-r)*z,(X+r)*z,(Y+130+r)*z],fill=c)
    return im.resize((180*2,420*2),Image.LANCZOS)
def frame(im,size,pad=0):
    b=im.getchannel('A').getbbox(); im=im.crop(b); w=max(im.size)+pad; z=Image.new('RGBA',(w,w)); z.paste(im,((w-im.width)//2,w-im.height)); return z.resize((size,size),Image.LANCZOS)
def armed(bust):
    """His sword stands on the same side, at the same slant and size, as on today's piece (quests/warrior-symbols)."""
    b=bust.crop(bust.getchannel('A').getbbox()); s=sword(); f=.93*b.height/s.height; s=s.resize((int(s.width*f),int(s.height*f)),Image.LANCZOS).rotate(9,expand=True,resample=Image.BICUBIC); s=s.crop(s.getchannel('A').getbbox())
    o=int(b.width*OVER); W=Image.new('RGBA',(b.width+s.width-o,b.height)); W.paste(b,(s.width-o,0)); L=Image.new('RGBA',W.size); L.paste(s,(0,b.height-s.height-4)); return Image.alpha_composite(W,L)
OVER=.27
for look in ('','-white','-grayhair'):
    if look: BEARD=(.50,.52,.57) if look=='-grayhair' else WHITE; LINEN=IRON=WHITE   # carved white like the princess and the Wizard, only his sword keeps its color
    for small,size,name,outer in ((False,440,'big-hero',7),(True,132,'hero',8)):
        A,st=hero(small)
        if look: A=[(m,l,t if t==BEARD else WHITE) for m,l,t in A]
        im=paint(A,st,small,outer)
        for n,p in ((name+look,im),(name+look+'-sword',armed(im))):
            q=frame(p,size); q.save(f'{OUT}/{n}.png'); q.save(f'{OUT}/{n}.webp',quality=90)
