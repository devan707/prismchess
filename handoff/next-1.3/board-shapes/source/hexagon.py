# Hexagon board: 61 cells in three colors, so no two neighbours match.
from boards import *
s=reset(); M=colors(); world(.5); A=.635; N=4; S3=math.sqrt(3)
def at(q,r): return (1.5*A*q,S3*A*(r+q/2))
cells=[(q,r) for q in range(-N,N+1) for r in range(-N,N+1) if abs(q+r)<=N]
hexa=lambda x,y,R,z,off=0:[(x+R*math.cos(math.radians(60*i+off)),y+R*math.sin(math.radians(60*i+off)),z) for i in range(6)]
D=(0,0)
W_=[('king',1,-4),('queen',0,-4),('crystal-dragon',-2,0),('octopus',2,-3),('rook',-4,0),('knight',4,-4),
    ('pawn',-3,-1),('pawn',1,-2),('pawn',3,-3),('pawn',-3,1)]
B_=[('king',0,4),('queen',-1,4),('dragon',*D),('cobra',2,1),('juggernaut',-3,4),('rook',4,0),
    ('pawn',-2,3),('pawn',1,2),('pawn',3,0),('pawn',-3,2)]
occ=[(q,r) for _,q,r in W_+B_]; assert len(occ)==len(set(occ)) and set(occ)<=set(cells)
way=[]
if os.environ.get('WAY','1')=='1':  # light the dragon's lines
    for dq,dr in((1,-1),(0,-1),(1,0),(-1,0),(0,1),(-1,1)):
        for k in range(1,9):
            c=(D[0]+dq*k,D[1]+dr*k)
            if c not in cells or c in occ: break
            way.append(c)
pal=[M['dark'],M['light'],M['mid']]
for q,r in cells:
    x,y=at(q,r); poly(lambda m,h,x=x,y=y:hexa(x,y,A-m*2/S3,h),pal[(q-r)%3])
dots([((*at(q,r),0),(0,0,1)) for q,r in way])
R0=S3*A*N+A*1.42
prism(lambda m,z:hexa(0,0,R0-m,z,30),-.40,-.05,M['frame'],.05)
prism(lambda m,z:hexa(0,0,R0*.975-m,z,30),-.06,-.044,M['line'],.004)
prism(lambda m,z:hexa(0,0,R0*.962-m,z,30),-.06,-.040,M['frame'],.004)
prism(lambda m,z:hexa(0,0,R0*.93-m,z,30),-.62,-.38,M['frame'],.05)
AZ=float(os.environ.get('AZ',-6)); a=math.radians(AZ)
room(M,-.62,dirn=(-math.sin(a),math.cos(a)),back=15,hz=2.,spread=.8)
for n,q,r in W_: put(n,'white',(*at(q,r),0),(1,.35,0) if n=='crystal-dragon' else (0,1,0),foot=.47,size=1.08)
for n,q,r in B_: put(n,'black',(*at(q,r),0),(0,-1,0),**(dict(foot=0.52,size=1.28) if n=='dragon' else dict(foot=0.47,size=1.08)))
lights(az=AZ)
el=math.radians(37); d=19; look=(0,-.1,.15)
camera((look[0]+d*math.sin(a)*math.cos(el),look[1]-d*math.cos(a)*math.cos(el),look[2]+d*math.sin(el)),look,lens=63)
shoot(W0=1800,H0=1800)
