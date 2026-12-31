# The king and his brother for the board, from their painted portraits, drawn as the story's other pieces are (see dungeon/cover/new-princess/source/board.py):
# white marble busts, black lines. The king has a face, a beard, fur and a gold crown with clear crystals, so he can't be taken for the Lich King's black skull.
# python3 -I pieces.py OUT   makes king and brother: big (440) and board size (132).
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
def king(small):
    st=15 if small else 11; A=[]; add=lambda m,lines=(),tint=WHITE:A.append((m,lines,tint))
    # breastplate, then the fur over his shoulders with its gold clasps and chain
    add(mask(curve(sym([(256,300),(196,320),(160,380),(158,430,1)]))),both([(180,404),(214,420),(256,424)],st*.6) if not small else ())
    fur=[(256,318),(196,286),(150,300),(118,336),(100,372,1),(124,370,1),(112,404,1),(140,394,1),(138,424,1),(166,404,1),(172,430,1),(196,402,1),(208,420,1),(226,386,1),(240,392,1),(256,366,1)]
    add(mask(curve(sym(fur),n=8)),[] if small else both([(136,336),(150,350)],st*.55)+both([(160,366),(172,384)],st*.55)+both([(172,322),(180,340)],st*.55)+both([(196,358),(204,374)],st*.55),FUR)
    add(pen([(200,374),(228,394),(256,400),(284,394),(312,374)],11 if not small else 14),(),GOLD)
    for x in (196,316): add(disc(x,368,17 if small else 15),(),GOLD)
    # hair behind, then the face
    add(mask(curve(sym([(256,112),(186,126),(160,176),(160,230),(172,270),(168,296,1),(206,300)]))),[] if small else both([(174,206),(178,240),(190,270)],st*.6))
    add(mask(curve(sym([(256,130),(198,140),(186,186),(190,232),(212,276),(256,296)]))),
        both([(202,192),(222,186),(242,194)],st*.85)+both([(209,209),(224,204),(239,211)],st*.62)+both([(224,211),(225,214)],st*1.05)+[([(249,206),(247,228),(243,238),(256,243),(269,238)],st*.6)])
    # beard: from the temples down, full round the chin
    beard=[(256,252),(236,247),(214,250),(202,232),(188,206,1),(176,214),(178,262),(198,308),(230,338),(256,352)]
    add(mask(curve(sym(beard))),both([(200,268),(212,300),(232,322)],st*.6)+([] if small else both([(232,296),(238,316),(248,334)],st*.55))+[([(234,272),(256,277),(278,272)],st*.85)])
    add(mask(curve(sym([(256,246),(236,242),(214,254),(204,268,1),(228,270),(256,262)]))))   # moustache
    # the crown: a gold band, five clear crystals, the tallest in front
    for x,top,w in ((176,62,13),(336,62,13),(214,40,15),(298,40,15),(256,14,18)):
        w*=1.12 if small else 1; add(mask([(x,top),(x+w,top+24),(x+w*.86,116),(x-w*.86,116),(x-w,top+24)]),[([(x-w*.1,top+22),(x-w*.1,108)],st*.36)] if not small else (),ICE)
    add(mask(curve([(156,104,1),(206,118),(256,122),(306,118),(356,104,1),(350,156,1),(304,168),(256,172),(208,168),(162,156,1)])),[] if small else [([(162,142),(208,154),(256,158),(304,154),(350,142)],st*.5)],GOLD)
    for x,y in ((256,138),(208,134),(304,134)): add(disc(x,y,9 if small else 8),(),ICE)
    foot(add); return A,st
def brother(small):
    st=15 if small else 11; A=[]; add=lambda m,lines=(),tint=WHITE:A.append((m,lines,tint))
    # hair behind, just to the collar, in waves
    add(mask(curve(sym([(256,74),(200,84),(172,128),(166,180),(158,220),(164,248),(150,270),(166,300),(200,312)]))),[] if small else both([(170,236),(176,262),(170,286)],st*.55),HAIR)
    # robe with wide shoulders, a line of buttons
    add(mask(curve(sym([(256,308),(206,316),(140,338),(108,384),(104,430,1)]))),both([(160,376),(166,404),(160,430)],st*.7)+[([(256,350),(256,430)],st*.6)],ROBE)
    for y in ((364,402) if small else (358,384,410)): add(disc(271,y,8 if small else 6.5),(),GOLD)
    # neck, and the high collar open at the throat
    add(mask(curve(sym([(256,262),(212,262),(208,326),(256,340)]))))
    add(mask(curve(sym([(256,346,1),(236,312,1),(206,276,1),(180,300),(186,336,1),(230,358,1),(256,360)]))),[([(256,344),(256,358)],st*.7)],ROBE)
    # ears, then the face: lean, shaven, a square jaw
    add(disc(184,194,17)|disc(328,194,17))
    add(mask(curve(sym([(256,98),(206,106),(186,150),(188,206),(200,250),(226,284),(256,292)]))),
        both([(202,168),(222,160),(243,166)],st*.8)+both([(206,188),(222,183),(240,189)],st*.6)+both([(223,190),(224,193)],st*1.05)+[([(248,186),(245,212),(240,226),(256,232),(271,226)],st*.6),([(230,253),(244,260),(268,260),(282,253)],st*.7)]+([] if small else both([(202,224),(210,240),(214,254)],st*.42)))
    # dark hair brushed straight back from a high forehead
    add(mask(curve([(256,54),(206,62),(176,96),(172,140),(180,172,1),(190,142),(206,120),(236,112),(262,116),(292,112),(312,128),(324,146),(332,172,1),(340,140),(336,96),(306,62)])),
        [([(240,64),(212,82),(196,112)],st*.6),([(270,62),(262,84),(258,106)],st*.5),([(296,68),(312,90),(320,118)],st*.6)] if not small else [([(238,66),(212,86),(200,112)],st*.55),([(284,66),(302,86),(312,112)],st*.55)],HAIR)
    # his reading glass, on a cord
    add(pen([(208,338),(222,366),(232,384)],7 if not small else 9),(),LEATHER); add(pen([(304,338),(272,358),(236,384)],7 if not small else 9),(),LEATHER)
    add(disc(232,398,19 if small else 17),(),GOLD); add(disc(232,398,10),(),ICE)
    foot(add); return A,st
def hawk(small):
    """The princess's hawk on a perch, looking the way she shoots."""
    st=15 if small else 11; A=[]; add=lambda m,lines=(),tint=WHITE:A.append((m,lines,tint))
    add(mask([(244,372),(268,372),(268,440),(244,440)]),(),WOOD)
    add(mask(curve([(176,330),(150,398),(128,446),(160,452,1),(196,400),(214,350)])),both([],1)[:0]+[([(180,372),(152,434)],st*.6)])            # tail
    add(mask(curve([(286,96),(330,116),(344,164),(338,230),(318,300),(276,352),(226,356),(190,320),(184,250),(206,180),(236,122)])),
        [([(300+dx,y),(312+dx,y+9),(324+dx,y)],st*.5) for dx,y in ((0,206),(-22,226),(4,240),(-20,262),(0,276),(-30,296))] if not small else [([(296,220),(308,230),(320,220)],st*.6),([(288,262),(300,272),(312,262)],st*.6)])   # body, barred breast
    add(mask(curve([(238,164),(272,196),(278,250),(254,310),(206,366),(158,404,1),(164,330),(178,250),(200,190)])),[([(196,262),(190,320),(174,372)],st*.6),([(222,262),(214,314),(194,358)],st*.6),([(248,258),(240,300),(220,338)],st*.6)],(.74,.76,.80))   # wing
    add(mask(curve([(346,112),(372,122),(376,150,1),(362,142),(344,146)])),(),GOLD)                                                            # beak
    add(mask(curve([(292,72),(334,80),(354,112),(348,148),(318,166),(276,156),(254,120),(264,86)])),[([(300,98),(322,100),(340,110)],st*.7),([(320,114),(322,118)],st*1.3)])   # head
    for x in (246,286): add(pen([(x,350),(x+2,376)],[20,16]),(),GOLD)
    add(mask(curve([(170,374,1),(346,374,1),(350,398,1),(166,398,1)])),(),WOOD)
    add(mask([(186,452),(192,430),(320,430),(326,452)])); add(mask(curve([(160,454,1),(352,454,1),(356,498,1),(156,498,1)]))); return A,st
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
    """His sword stands beside him, as the Warrior's does, on the other side, so in a fight the two blades meet."""
    b=bust.crop(bust.getchannel('A').getbbox()); W=Image.new('RGBA',(b.width+330,b.height)); W.paste(b,(0,0)); s=sword(); f=.84*b.height/s.height; s=s.resize((int(s.width*f),int(s.height*f)),Image.LANCZOS).rotate(-9,expand=True,resample=Image.BICUBIC); L=Image.new('RGBA',W.size); L.paste(s,(b.width-150,b.height-s.height-2)); return Image.alpha_composite(W,L)
for n,f in (('king',king),('brother',brother),('hawk',hawk)):
    for small,size,name,outer in ((False,440,f'big-{n}',7),(True,132,n,8)):
        A,st=f(small); im=paint(A,st,small,outer); im=armed(im) if n=='king' else im; im=frame(im,size); im.save(f'{OUT}/{name}.png'); im.save(f'{OUT}/{name}.webp',quality=90)
