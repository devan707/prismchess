# cry3.py : the three levels. Small = head only, few flat facets. Middle = whole piece. Big = whole piece with the beam.
import cry; from cry2 import *
# ---- small, drawn on a 32 grid
def small(ice=0,ol=1.5,px=32):
    ice=ice>.4
    A=dict(a=(1.2,19.6),b=(4.2,13.4),c=(6.9,16.0),d=(11.0,12.2),e=(13.6,8.6),f=(18.6,.8),g=(20.7,7.4),h=(28.8,1.4),i=(25.6,10.6),j=(31.,12.6),k=(27.8,16.8),l=(31.2,21.4),m=(27.6,24.8),n=(28.8,31.4),o=(13.6,31.4),p=(17.6,26.2),q=(9.2,26.4),r=(3.6,25.2),s=(1.4,22.6),
      A=(16.2,13.6),B=(21.6,12.6),C=(22.2,20.6),D=(10.4,19.0),E=(17.4,20.6),G=(17.6,7.9),H=(22.6,27.4))
    c=dict(p=(244,158,182),P=(250,196,206),o=(249,196,150),y=(246,226,160),m=(128,212,180),s=(140,198,240),v=(154,142,230),V=(126,116,212),r=(212,152,220)) if not ice else dict(p=(222,214,240),P=(248,246,252),o=(250,226,222),y=(244,242,232),m=(170,216,220),s=(128,176,232),v=(136,132,220),V=(104,108,200),r=(190,150,216))
    T=[('a b c D','p'),('c d A D','P'),('d e G A','P'),('e f G','p'),('f g G','v'),('g h B','P'),('h i B','s'),('G g B A','o'),('A B C E','m'),('A E D','y'),('a D E q r s','s'),('E C p q','V'),('B i k C','s'),('i j k','r'),('k l m','r'),('C k m H','v'),('p C H o','o'),('H m n o','r')]
    P=lambda ks:' '.join('%g,%g'%A[z] for z in ks.split()); O='a b c d e f g h i j k l m n o p q r s'
    b=f'<polygon points="{P(O)}" fill="{INK}" stroke="{INK}" stroke-width="{ol*2}" stroke-linejoin="round"/>' if ol else ''
    b+=''.join(f'<polygon points="{P(k)}" fill="{hx(c[v])}" stroke="{hx(c[v])}" stroke-width=".25" stroke-linejoin="round"/>' for k,v in T)
    b+=f'<polygon points="9.4,18.4 12.4,13.6 20.6,10.8 19.4,15.6 15.6,18.6 12.6,18.8" fill="{INK}"/><polygon points="13.1,17.2 17.9,13.6 17.6,15.4 15.2,17.3" fill="#fff"/><polygon points="14.9,17.3 16.4,14.8 17.9,13.6 17.6,15.4 15.2,17.3" fill="#8ff0dd"/>'
    if px>24: b+=f'<polyline points="3.6,23.0 7.0,21.6 9.6,22.8 13.4,21.6" fill="none" stroke="{INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"/>'
    m=ol+.1; return svg(b,'',(-m+.6,-m+.4,32+2*m-.6,32+2*m-.6))
def tiny(ice=0,ol=.5):   # 16 px : its own drawing on a 16 grid, most corners on whole or half pixels
    ice=ice>.4; c=dict(L='#ffdfe2',p='#f58fb0',s='#7cc0f4',v='#8273e4',m='#8fe3c0',o='#ffd09a') if not ice else dict(L='#ffffff',p='#cfc6f0',s='#94c2ee',v='#6f78d8',m='#c4ecee',o='#f4ecf4')
    T=[('0,9.5 1,6 2.8,8.6 4,11.6 0,12','p'),('2.8,8.6 5.5,6.4 9,5 11,6.5 9.5,11 4,11.6','L'),('5.5,6.4 9,-.2 10.4,5.4 9,6.4','p'),('10,5.6 16,0 13.4,6.6 11.6,8','s'),('10,6 13.4,6.6 13.4,10 10.5,13 9.5,11','s'),('0,12 4,11.6 9.5,11 10.5,13 8.6,14.4 2,14.4','m'),('13,6.2 16.2,6.6 13.6,9','v'),('13.4,8.6 16.2,11 13.4,12.6','v'),('13.4,8.6 13.6,13 15,16 8.4,16 8.6,14.4 10.5,13','v')]
    O='0,9.5 1,6 2.8,8.6 5.5,6.4 9,-.2 10.4,5.2 16,0 13.6,6.2 16.2,6.6 14,8.8 16.2,11 14,12.8 15,16 8.4,16 8.6,14.4 2,14.4 0,12'
    b=f'<polygon points="{O}" fill="{INK}" stroke="{INK}" stroke-width="{ol*2}" stroke-linejoin="round"/>'+''.join(f'<polygon points="{p}" fill="{c[k]}"/>' for p,k in T)
    b+=f'<polygon points="4.4,10.2 5.2,7.9 10.8,5.9 10,9 8,10.2" fill="{INK}"/><rect x="6.9" y="8" width="2" height="1.15" fill="#fff"/><polygon points="1.4,12.1 7.6,11.7 7.6,12.7 1.4,13" fill="{INK}" fill-opacity=".85"/>'
    return svg(b,'',(-.35,-.35,16.7,16.7))
VB=(-60,-10,1980,2270); full=lambda **k:(lambda d,b:svg(b,d,VB))(*dragon(**k))
def tile(sz=2400):   # app icon ground: deep green with a quiet glow, whole piece on it
    d,b=dragon(outline=30); D=d+f'<radialGradient id="bg" cx=".46" cy=".40" r=".80"><stop offset="0" stop-color="#2b7a66"/><stop offset=".55" stop-color="#14463d"/><stop offset="1" stop-color="#08211f"/></radialGradient>'
    return svg(f'<rect x="-1500" y="-1300" width="4900" height="4900" fill="url(#bg)"/><g>{b}</g>',D,(925-sz/2,1130-sz/2,sz,sz))
def big(light=0):
    d,b=dragon(outline=24 if not light else 26); ex,ey=700,842; ox,oy=1230,770
    cols=['#f7a8c0','#f9c79f','#f5e6a2','#a9e6c8','#a3cff5','#b9a8f0']; D=d+'<filter id="bl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="84"/></filter><filter id="b2" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="16"/></filter><filter id="b3" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="30"/></filter>'
    D+=f'<radialGradient id="fd" gradientUnits="userSpaceOnUse" cx="{ox}" cy="{oy}" r="1480"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".50" stop-color="#fff" stop-opacity=".80"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="mk" maskUnits="userSpaceOnUse" x="-1500" y="-1200" width="5200" height="4600"><rect x="-1500" y="-1200" width="5200" height="4600" fill="url(#fd)"/></mask>'
    D+=f'<linearGradient id="bm" gradientUnits="userSpaceOnUse" x1="-1000" y1="260" x2="{ex}" y2="{ey}"><stop offset=".17" stop-color="{"#fff" if not light else "#b9cfe6"}" stop-opacity="0"/><stop offset=".45" stop-color="{"#fff" if not light else "#b9cfe6"}" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>'
    fan=''; a0,a1=-24,34; n=len(cols)
    for i,c in enumerate(cols):
        p,q=[math.radians(a0+(a1-a0)*(i+z)/n) for z in(-.75,1.75)]; R=2300; fan+=f'<polygon points="{ox},{oy} {ox+R*math.cos(p):.0f},{oy+R*math.sin(p):.0f} {ox+R*math.cos(q):.0f},{oy+R*math.sin(q):.0f}" fill="{c}" fill-opacity="{.58 if not light else .62}"/>'
    beam=f'<polygon points="-1000,196 {ex},{ey-12} {ex},{ey+12} -1000,268" fill="url(#bm)" filter="url(#b2)"/><polygon points="-1000,222 {ex},{ey-7} {ex},{ey+7} -1000,244" fill="url(#bm)"/>'
    glow=f'<circle cx="{ex}" cy="{ey}" r="90" fill="#fff" fill-opacity=".42" filter="url(#b3)"/><path d="M{ex-120},{ey} L{ex-7},{ey-6} L{ex},{ey-95} L{ex+7},{ey-6} L{ex+120},{ey} L{ex+7},{ey+6} L{ex},{ey+95} L{ex-7},{ey+6} Z" fill="#fff" fill-opacity=".95"/>'
    return svg(f'<g mask="url(#mk)"><g filter="url(#bl)">{fan}</g></g>{b}{beam}{glow}',D,(-700,-130,3300,2500))
def head(w,ice): return png(small(ice,px=w),w) if w>16 else png(tiny(ice),16)
def rnd(im,kind):
    k=im.width*4; m=Image.new('L',(k,k),0); d=ImageDraw.Draw(m); d.ellipse((0,0,k-1,k-1),fill=255) if kind=='o' else d.rounded_rectangle((0,0,k-1,k-1),k*.22,fill=255); im=im.convert('RGBA'); im.putalpha(m.resize(im.size,Image.LANCZOS)); return im
TK=((.12,'1. Rainbow crystal'),(.62,'2. Frosted crystal'))
if __name__=='__main__':
    from ui2 import F as FN
    W=2000; RH=1210; o=Image.new('RGB',(W,2*RH),(13,19,25)); D=ImageDraw.Draw(o)
    for r,(ice,n) in enumerate(TK):
        cry.MODE['ice']=ice; y=r*RH; D.rectangle((1000,y,W,y+RH),fill=(246,247,249)); D.text((36,y+24),n,font=FN('SemiBold',38),fill=(236,240,244))
        for lx,l in ((0,0),(1000,1)):
            tx=(150,162,174) if not l else (92,102,114); q=png(big(l),990); o.paste(q,(lx+5,y+80),q); T=lambda x,yy,s: D.text((lx+x,yy),s,font=FN('Medium',20),fill=tx)
            T(36,y+846,'App icon'); q=rnd(png(tile(),180),'s'); o.paste(q,(lx+36,y+880),q); q=rnd(png(tile(2720),120),'o'); o.paste(q,(lx+240,y+910),q)
            T(404,y+846,'In the app'); x=404
            for w in (96,64,44): q=png(full(outline=28 if w>70 else 34,lines=1 if w>70 else 1.3,edges=1 if w>70 else 0,mouthw=20 if w>70 else 28),w); o.paste(q,(lx+x,y+990-q.height),q); x+=w+22
            T(690,y+846,'Browser tab'); x=690
            for w in (48,32,16): q=head(w,ice); o.paste(q,(lx+x,y+930-q.height//2),q); x+=w+26
            T(404,y+1010,'16 px, enlarged'); q=head(16,ice).resize((128,128),0); o.paste(q,(lx+404,y+1044),q); T(690,y+1010,'32 px, enlarged'); q=head(32,ice).resize((128,128),0); o.paste(q,(lx+690,y+1044),q)
    o.save('crystal-logo.png',optimize=True); o.save('t.png')
