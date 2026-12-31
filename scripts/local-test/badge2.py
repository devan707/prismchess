exec(open('/tmp/badge.py').read().split("out(eyefill|lines")[0])
def line(w,name,eyeon=True):
    s2=nd.binary_opening(sil,iterations=2)
    ring=s2&~nd.binary_erosion(s2,iterations=w)
    keep=ring|(lines&s2)
    if eyeon: keep|=th(eyefill,1)
    global sil_
    m=Image.fromarray((keep*255).astype('uint8')); m=m.crop(m.getbbox()); s=max(m.size)
    q=Image.new('L',(s,s)); q.paste(m,((s-m.width)//2,(s-m.height)//2)); q=q.resize((92,92),Image.LANCZOS)
    b=Image.new('L',(96,96)); b.paste(q,(2,2)); im=Image.new('RGBA',(96,96),(255,255,255,0)); im.putalpha(b); im.save(name,optimize=True)
lines=np.zeros_like(ink)
for yy in (363,448): lines|=(abs(y-yy)<=10)
line(20,'/tmp/o1.png'); line(26,'/tmp/o2.png')
c=Image.new('RGBA',(1000,330),(30,32,36,255))
for i,f in enumerate(('b1','o1','o2')):
    b=Image.open(f'/tmp/{f}.png'); X=i*330
    c.alpha_composite(b.resize((240,240)),(X+5,5))
    for j,s in enumerate((24,36,48,72)): c.alpha_composite(b.resize((s,s),Image.LANCZOS),(X+10+j*62,250))
c.save('/tmp/o.png')
z=c.crop((0,245,1000,330)).resize((2000,170),Image.NEAREST); z.save('/tmp/oz.png')
