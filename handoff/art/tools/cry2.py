# cry2.py : builds the SVG files from the facets
from cry import *
import resvg_py, io, base64
hx=lambda c:'#%02x%02x%02x'%tuple(int(max(0,min(255,v))+.5) for v in c)
pt=lambda ks:' '.join(f'{V[a][0]},{V[a][1]}' for a in ks)
INK='#141a33'
MOUTH='l0 l1 l2 l3 l4 l5 l6'.split(); JAW='s10 j1 j2 j3 j4 j5'.split(); BELLY='d1 d2 d3 d4 d5'.split()
STR=[(JAW,1.),('h2 h6 h4'.split(),.5),('s8 g3 s9 g9 s10'.split(),.5),('g6 f1 f4 f5 f6 f7 f8 d1'.split(),.85),(BELLY,.55),('p1 P1'.split(),1.),('p4 P4'.split(),1.),('u3 U3'.split(),1.),('g6 y1'.split(),0),('n1 n2 n3 n4 n5 n6'.split(),.40)]
def dragon(detail=2,grad=True,lines=1.,outline=26,eye=1,edges=1,idp='a',mouthw=20,light_rim=0):
    D=[];S=[]
    for i,f in enumerate(F):
        c,d,n,t=facet(f); P=np.array([V[k][:2] for k in f],float)
        if grad:
            u=np.array([-.64,-.77]); pr=P@u; a,b=P[pr.argmax()],P[pr.argmin()]; c1=c+(255-c)*.26; c2=c*.90+pal(t+.16,DEEP)*.10
            D.append(f'<linearGradient id="{idp}{i}" gradientUnits="userSpaceOnUse" x1="{a[0]:.0f}" y1="{a[1]:.0f}" x2="{b[0]:.0f}" y2="{b[1]:.0f}"><stop offset="0" stop-color="{hx(c1)}"/><stop offset="1" stop-color="{hx(c2)}"/></linearGradient>'); fill=f'url(#{idp}{i})'
        else: fill=hx(c)
        S.append(f'<polygon points="{pt(f)}" fill="{fill}" stroke="{hx(c)}" stroke-width="2.5" stroke-linejoin="round"/>')
    if edges:   # light catching the cut edges: only where two facets meet at a clear angle
        seen={}
        for f in F:
            _,d,n,t=facet(f)
            for a,b in zip(f,f[1:]+f[:1]): seen.setdefault(tuple(sorted((a,b))),[]).append((d,n))
        for (a,b),L in seen.items():
            if len(L)==2:
                k=1-float(L[0][1]@L[1][1]); hi=max(L[0][0],L[1][0])
                if k>.06 and hi>.25: S.append(f'<polyline points="{pt((a,b))}" fill="none" stroke="#fff" stroke-opacity="{min(.85,.25+k*1.1):.2f}" stroke-width="{5*edges:.1f}" stroke-linecap="round"/>')
    for ks,w in STR:
        if w*lines>0: S.append(f'<polyline points="{pt(ks)}" fill="none" stroke="{INK}" stroke-opacity="{.80*min(1,.5+w*.5)}" stroke-width="{13*w*lines:.1f}" stroke-linejoin="round" stroke-linecap="round"/>')
    S.append(f'<polyline points="{pt(MOUTH)}" fill="none" stroke="{INK}" stroke-width="{mouthw}" stroke-linejoin="round" stroke-linecap="round"/>')
    S.append(f'<polygon points="240,1110 262,1050 312,1030 300,1078" fill="{INK}"/>')
    if eye:
        S.append(f'<polygon points="575,915 640,800 800,700 1000,622 1004,650 880,722 872,806 794,888 686,908 640,868" fill="{INK}"/>')
        D.append(f'<linearGradient id="{idp}e" gradientUnits="userSpaceOnUse" x1="668" y1="880" x2="850" y2="740"><stop offset="0" stop-color="#ff9db4"/><stop offset=".28" stop-color="#ffd58a"/><stop offset=".52" stop-color="#a6f5cf"/><stop offset=".76" stop-color="#8fd0ff"/><stop offset="1" stop-color="#b9a2ff"/></linearGradient>')
        S.append(f'<polygon points="672,850 760,790 852,736 846,798 780,868 696,886" fill="url(#{idp}e)"/><polygon points="752,796 776,783 790,842 776,870 760,846" fill="{INK}"/><polygon points="700,846 730,826 728,846 706,862" fill="#fff" fill-opacity=".95"/>')
    out=''
    if light_rim: out+=f'<polygon points="{pt(OUT)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="{outline+light_rim*2}" stroke-linejoin="round"/>'
    if outline: out+=f'<polygon points="{pt(OUT)}" fill="{INK}" stroke="{INK}" stroke-width="{outline*2}" stroke-linejoin="round"/>'
    return ''.join(D),out+''.join(S)
def svg(body,defs,vb,extra=''): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]:g} {vb[1]:g} {vb[2]:g} {vb[3]:g}">{extra}<defs>{defs}</defs>{body}</svg>'
def png(s,w):
    b=resvg_py.svg_to_bytes(svg_string=s,width=w); return Image.open(io.BytesIO(bytes(b))).convert('RGBA')
if __name__=='__main__':
    d,b=dragon(); s=svg(b,d,(20,10,1820,2230)); open('cr_full.svg','w').write(s); i=png(s,1100); o=Image.new('RGB',(2000,1348),(14,20,26)); ImageDraw.Draw(o).rectangle((1100,700,2000,1348),fill=(244,245,248)); o.paste(i,(0,0),i)
    x=1120
    for w in (300,150,90,60,44,32): q=png(s,w); o.paste(q,(x,40),q); o.paste(q,(x,740),q); x+=w+20
    o.save('t.png'); print(i.size)
