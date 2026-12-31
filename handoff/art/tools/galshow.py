# galshow.py out cat... : every piece in the categories, marble and emerald, big and at phone size
import sys,glob,os; from PIL import Image
G='/mnt/project-files/ludo-prism-chess/gallery/'; fs=[f for c in sys.argv[2:] for f in sorted(glob.glob(G+c+'/marble/*_white.png'))]; S=150; cols=6; rows=-(-len(fs)//cols); o=Image.new('RGB',(cols*(2*S+10),rows*(2*S+50)),(24,30,34))
for k,f in enumerate(fs):
    x,y=k%cols*(2*S+10),k//cols*(2*S+50)
    for i,l in enumerate(('marble','emerald')):
        for j,c in enumerate(('white','black')):
            q=Image.open(f.replace('/marble/',f'/{l}/').replace('_white',f'_{c}')); o.paste(((176,190,196),(62,82,92))[(i+j)%2],(x+j*S,y+i*S,x+j*S+S,y+i*S+S)); z=q.resize((S-8,S-8),Image.LANCZOS); o.paste(z,(x+j*S+4,y+i*S+4),z); u=x+(i*2+j)*42; o.paste(((176,190,196),(62,82,92))[(i+j)%2],(u,y+2*S+2,u+40,y+2*S+42)); z=q.resize((38,38),Image.LANCZOS); o.paste(z,(u+1,y+2*S+3),z)
o.save(sys.argv[1])
