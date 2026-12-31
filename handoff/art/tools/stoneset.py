from PIL import Image,ImageFilter
import sys
for p in sys.argv[1:]:
    for c in('white','black'):
        i=Image.open(f'stone_hi/{p}_{c}.png'); hf={'Q':.98,'N':.92,'R':.80,'P':.76,'X':.96,'B':.92}.get(p,1); W=1000 if p=='J' else 488; k=min((W-18)/i.width,470*hf/i.height); i=i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
        S=(1024 if p=='J' else 512,512); o=Image.new('RGBA',S,(0,0,0,0)); y=(512-i.height)//2 if p in 'JH' else 494-i.height; o.paste(i,((S[0]-i.width)//2,y)); a=o.getchannel('A')
        if c=='black': i=o.convert('RGBA'); px=Image.eval(i.convert('RGB'),lambda v:min(255,int(v*1.35+4))).convert('RGBA'); px.putalpha(a); o=px; layers=[((12,16,20),19),((196,214,224),13)]
        else: layers=[((10,14,18),13)]
        b=Image.new('RGBA',S,(0,0,0,0))
        for col,w in layers: l=Image.new('RGBA',S,col+(255,)); l.putalpha(a.filter(ImageFilter.MaxFilter(w)).filter(ImageFilter.GaussianBlur(.9))); b.alpha_composite(l)
        b.alpha_composite(o); b.save(f'stone/{p}_{c}.png')
