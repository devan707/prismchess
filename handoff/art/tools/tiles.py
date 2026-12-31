import sys
from PIL import Image, ImageDraw
T={'slate':('#ECE7DA','#53556F'),'emerald':('#F0E7CF','#2F6B57'),'walnut':('#EACFA2','#8C5C3E'),'night':('#A3A7D3','#34355F'),'rose-gold':('#F6E6DD','#A5636B')}
def h(c): return tuple(int(c[i:i+2],16) for i in(1,3,5))
def mix(a,b,t): return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
S=1024
for n,(l,d) in T.items():
    for k,c in(('light',h(l)),('dark',h(d))):
        im=Image.new('RGB',(S,S),c); dr=ImageDraw.Draw(im)
        up=mix(c,(255,255,255),.10 if k=='dark' else .30); dn=mix(c,(0,0,0),.045)
        q=S//2
        # quiet prism facets: four triangles meeting in the middle
        dr.polygon([(0,0),(S,0),(q,q)],fill=mix(c,up,.45)); dr.polygon([(0,S),(S,S),(q,q)],fill=mix(c,dn,.7))
        dr.polygon([(0,0),(0,S),(q,q)],fill=mix(c,up,.18)); dr.polygon([(S,0),(S,S),(q,q)],fill=mix(c,dn,.35))
        m=70; ln=mix(c,(255,255,255) if k=='dark' else (120,90,40),.13)
        dr.rectangle([m,m,S-m,S-m],outline=ln,width=10)
        for x,y in((m,m),(S-m,m),(m,S-m),(S-m,S-m)): dr.polygon([(x-34,y),(x,y-34),(x+34,y),(x,y+34)],fill=ln)
        im.resize((256,256),Image.LANCZOS).save(f'tiles/{n}_{k}.png')
