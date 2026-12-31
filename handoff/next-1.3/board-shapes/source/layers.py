# Layered board: three 5 by 5 boards, each higher and farther back, joined by glass stairs.
from boards import *
s=reset(); M=colors(); world(.5); N=5; C=1.12; DX=[0,1.12,0]; DY=3.35; DZ=2.75
def at(l,c,r): return Vector(((c-2)*C+DX[l],(r-2)*C+l*DY,l*DZ))
glass=clearglass()
STAIRS=[(0,1),(1,3)]  # board and column; each stair stands on rows 0 to 2 there and lands on a cell of the next board
W_=[('king',0,2,0),('queen',0,3,1),('rook',0,4,0),('octopus',0,0,1),('pawn',0,0,3),('pawn',0,4,2),('crystal-dragon',1,0,2),('pawn',1,2,0),('pawn',1,4,1)]
B_=[('king',2,1,4),('queen',2,0,4),('juggernaut',2,4,2),('dragon',2,2,1),('cobra',1,2,3),('rook',2,2,4),('pawn',2,3,3),('pawn',2,0,2),('lich',1,0,4)]
sq=lambda c,h0,m,h:[(c.x-h0+m,c.y-h0+m,c.z+h),(c.x+h0-m,c.y-h0+m,c.z+h),(c.x+h0-m,c.y+h0-m,c.z+h),(c.x-h0+m,c.y+h0-m,c.z+h)]
for l in range(3):
    for c in range(N):
        for r in range(N): q=at(l,c,r); poly(lambda m,h:sq(q,C/2,m,h),M['dark' if (c+r+l)%2==0 else 'light'],t=.10)
    q=at(l,2,2); H=C*2.5
    prism(lambda m,z:sq(q,H+.20,m,z),-.26,-.03,M['frame'],.035); prism(lambda m,z:sq(q,H+.12,m,z),-.04,-.024,M['line'],.003); prism(lambda m,z:sq(q,H+.085,m,z),-.04,-.020,M['frame'],.003)
    if l:
        for sx in(-1,1):
            for sy in(-1,1):
                x,y=q.x+sx*(H+.08),q.y+sy*(H+.08); z0=-.56; z1=q.z-.24
                lower=at(l-1,2,2)
                if abs(x-lower.x)<=H+.2 and abs(y-lower.y)<=H+.2: continue  # no post in the middle of the board below
                hh=z1-z0; lathe([(.20,0),(.20,.06),(.13,.14),(.085,.24),(.075,hh/2),(.085,hh-.24),(.13,hh-.14),(.19,hh-.06),(.19,hh)],M['frame'],32,'post',(x,y,z0))
prism(lambda m,z:sq(at(0,2,2),C*2.5+.36,m,z),-.56,-.24,M['frame'],.05)
# stairs: thin glass steps on two slim rails, from a cell on one board to the front edge of the next
for l,c in STAIRS:
    top=at(l+1,0,0); xt=at(l,c,0).x; y1=top.y-C/2-.20; run=2.0; n=9
    for k in range(n):
        f=(k+1)/n; z=l*DZ+f*DZ-.02; y=y1-run*(1-f)-run/n/2+.02; w=.40
        prism(lambda m,zz:[(xt-w+m,y-.15+m,zz),(xt+w-m,y-.15+m,zz),(xt+w-m,y+.15-m,zz),(xt-w+m,y+.15-m,zz)],z-.07,z,glass,.012,'step')
    for sx in(-1,1):
        a=Vector((xt+sx*.43,y1-run-.16,l*DZ+.0)); b=Vector((xt+sx*.43,y1,(l+1)*DZ-.10)); d=b-a
        P=[(a+Vector((dx,0,dz)),b+Vector((dx,0,dz))) for dx,dz in((-.022,-.06),(.022,-.06),(.022,.06),(-.022,.06))]
        V=[x for x,_ in P]+[y for _,y in P]; build('rail',V,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(0,3,2,1),(4,5,6,7)],M['line'],False)
occ=[x[1:] for x in W_+B_]; assert len(occ)==len(set(occ)) and not any((l,c,r) in occ for l,c in STAIRS for r in range(3))
dots([(at(*q),(0,0,1)) for q in((1,1,2),(1,2,2),(2,4,0),(2,4,1))])  # the crystal dragon: along its row, then up the stairs
room(M,-.56,center=(0,3),dirn=(.3,1),back=17,hz=8,spread=1.)
for n,*q in W_: put(n,'white',at(*q),(1,.25,0) if n=='crystal-dragon' else (0,1,0),foot=.47,size=1.05)
for n,*q in B_: put(n,'black',at(*q),(0,-1,0),**(dict(foot=0.53,size=1.3) if n=='dragon' else dict(foot=0.47,size=1.05)))
AZ=float(os.environ.get('AZ',-24)); a=math.radians(AZ); lights(cx=.5,cy=3,az=AZ,span=7)
for l in(0,1):  # light under each upper board, so what stands there can be seen
    q=at(l+1,2,2); area((q.x,q.y-.3,q.z-.34),(q.x,q.y-.9,q.z-5),4.2,70,(.93,.95,1))
el=math.radians(24); d=26; look=(-.02,2.9,3.0)
camera((look[0]+d*math.sin(a)*math.cos(el),look[1]-d*math.cos(a)*math.cos(el),look[2]+d*math.sin(el)),look,lens=59)
shoot()
