# Sphere board: sixteen columns, five bands and two round pole cells on a turned stand.
from boards import *
s=reset(); M=colors(); world(.5); R=3.2; n=16; B=22.5; CZ=5.35; TILT=Matrix.Rotation(math.radians(float(os.environ.get('TILT',6))),3,'X')@Matrix.Rotation(math.radians(-5),3,'Y')
O=Vector((0,0,CZ)); rad=math.radians
def dirn(lon,lat): a,b=rad(lon),rad(lat); return TILT@Vector((math.cos(b)*math.sin(a),-math.cos(b)*math.cos(a),math.sin(b)))
def P(lon,lat,h=0): return O+dirn(lon,lat)*(R+h)
# a cell is (column, band): column 0 is right of the middle, band 0 touches the equator from above, band 3 is the pole
BANDS=[-3,-2,-1,0,1,2]
def mid(c,b):
    if b>=3: return 0,90
    return (c+.5)*360/n,(b+.5)*B
for b in BANDS:
    for c in range(n):
        w=R*rad(360/n)*math.cos(rad((b+.5)*B)); lo,la=c*360/n,b*B
        patch(lambda u,v,h:P(lo+u*360/n,la+v*B,h),M['dark' if (c+b)%2 else 'light'],8,8,su=w,sv=R*rad(B))
V=[];F=[];N_=96
rings=[(67.5+math.degrees((.012+m)/R),h if h>-1 else -.16) for m,h in PROFILE]; l0=rings[-1][0]; rings+=[(l0+(90-l0)*k/10,0) for k in range(1,10)]
for la,h in rings: V+=[P(360*i/N_,la,h) for i in range(N_)]
for k in range(len(rings)-1):
    for i in range(N_): j=(i+1)%N_; F.append((k*N_+i,k*N_+j,(k+1)*N_+j,(k+1)*N_+i))
b0=(len(rings)-1)*N_; F.append(tuple(range(b0,b0+N_))); build('pole',V,F,M['mid'])
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=R-.10,location=O); core=bpy.context.object; core.data.materials.append(M['line']); core.data.polygons.foreach_set('use_smooth',[True]*len(core.data.polygons))
# the stand, turned like the foot of a chess piece
z=CZ; prof=[(2.55,0),(2.62,.06),(2.62,.34),(2.50,.44),(2.30,.50),(2.30,.58),(2.36,.66),(2.30,.80),(2.02,.98),(1.62,1.16),(1.36,1.40),(1.26,1.64),(1.30,1.86),(1.46,2.04),(1.72,2.16),(1.86,2.26),(1.90,2.36),(1.86,2.46),(1.74,2.50),(1.5,2.42)]
lathe(prof,M['frame'],160,'stand'); lathe([(2.305,.50),(2.33,.50),(2.33,.575),(2.305,.575)],M['line'],160)
W_=[('king',-4,1),('queen',-4,-1),('crystal-dragon',-3,0),('octopus',-5,0),('rook',-4,-2),('pawn',-2,1),('pawn',-4,2),('pawn',-2,-2)]
B_=[('dragon',0,3),('king',3,1),('queen',3,-1),('cobra',3,0),('rook',3,-2),('pawn',2,2),('pawn',1,1),('pawn',1,-2)]
occ=[((c%n,b) if b<3 else (0,3)) for _,c,b in W_+B_]; assert len(occ)==len(set(occ)),occ
def stand(side,name,c,b):
    lo,la=mid(c,b); p=P(lo,la); u=dirn(lo,la); east=TILT@Vector((math.cos(rad(lo)),math.sin(rad(lo)),0)); f=-east if side=='black' else east
    if b>=3: f=Vector((-.12,-1,0))
    fr=.62 if name=='dragon' else .42; p=p-u*(fr*fr/2/R)  # a flat foot on a round cell: sink it until its rim touches
    put(name,side,p,f,u,foot=.62 if name=='dragon' else .46 if b<2 else .32,size=1.5 if name=='dragon' else 1.08)
for q in W_: stand('white',*q)
for q in B_: stand('black',*q)
way=[]  # from the pole the dragon looks down every column at once
for c in(-3,-2,-1,0,1):
    for b in(2,1,0,-1,-2):
        if (c%n,b) in occ: break
        way.append((c,b))
dots([(P(*mid(*q)),dirn(*mid(*q))) for q in way],r=.15)
AZ=0; a=0
room(M,0,dirn=(.1,1),back=17,hz=6.,spread=.85); lights(az=AZ,span=6)
area((-7,-9,9),(0,0,CZ),4,700,(1,.97,.93))
el=rad(float(os.environ.get('EL',17))); d=24; lk=(0,0,5.0)
camera((lk[0],lk[1]-d*math.cos(el),lk[2]+d*math.sin(el)),lk,lens=float(os.environ.get('LENS',66))); shoot()
