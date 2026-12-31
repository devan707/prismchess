from PIL import Image
I='/mnt/project-files/prism-chess-1.3/dungeon/page/img/'; o=lambda f:Image.open(f).convert('RGBA')
W=Image.new('RGBA',(1500,640),(38,48,52,255)); x=10
for q in(o('archer/big-arc.png'),o(I+'big-war.webp'),o(I+'big-wiz.webp')): W.alpha_composite(q.resize((400,400),Image.LANCZOS),(x,10)); x+=420
y=430
for j,z in enumerate((33,48,96)):
    x=10+[0,330,760][j]
    for k,p in enumerate(('arc','war','wiz','uarc','ass','ske')):
        q=o(f'archer/{p}.png') if 'arc' in p else o(I+p+'.webp'); t=o(I+('light' if k%2 else 'dark')+'.webp').resize((z,z)); W.alpha_composite(t,(x,y)); e=int(z*.92); W.alpha_composite(q.resize((e,e),Image.LANCZOS),(x+(z-e)//2,y+(z-e)//2)); x+=z+6
W.convert('RGB').save('m.png')
