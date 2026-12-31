import sys,os,subprocess
from PIL import Image
hs=sys.argv[1:]; H=900; ims=[]
for h in hs:
    p=f'in/{h}.webp'
    if not os.path.exists(p) or os.path.getsize(p)<500:
        for e in('webp','png'):
            if subprocess.run(['curl','-sf','-o',p,f'https://storage.googleapis.com/ludo-assets/{h}.{e}']).returncode==0: break
        else: print('missing',h); continue
    q=Image.open(p).convert('RGBA'); print(h,q.size); q=q.resize((round(q.width*H/q.height),H),Image.LANCZOS); ims.append(q)
o=Image.new('RGB',(sum(q.width for q in ims),H),(200,204,214)); x=0
for q in ims: o.paste(q,(x,0),q); x+=q.width
o.save('t.png')
