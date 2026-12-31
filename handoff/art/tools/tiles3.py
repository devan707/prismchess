# tiles3.py : Prism board squares, version 2: frosted glass with a breath of color, no triangles of color
import os,shutil,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
import glass as g
B='/mnt/project-files/ludo-prism-chess/board-squares/'; O='/mnt/project-files/ludo-prism-chess/older-versions/board-squares-prism-v1/'; os.makedirs(O,exist_ok=True)
N=768; yy,xx=np.mgrid[0:N,0:N]/N
for k in('light','dark'):
    if not os.path.exists(O+f'prism_{k}.png'): shutil.copy(B+f'prism_{k}.png',O)
    n1=g.cld(N,N,420,5); gr=nd.gaussian_filter(np.random.default_rng(4).normal(size=(N,N)),1.6); gr/=gr.std()
    c=g.haze(.5+(xx+yy-1)*.40+.06*n1,np.full((N,N),.30)); base=np.array([224,230,236.]) if k=='light' else np.array([52,66,76.]); a=.34 if k=='light' else .20
    im=base*(1-a)+c*a; im*=(1+.05*(.5-yy))[...,None]; im+=gr[...,None]*1.6
    i=Image.fromarray(im.clip(0,255).astype('uint8')).convert('RGBA'); l=Image.new('RGBA',i.size,(0,0,0,0)); d=ImageDraw.Draw(l); w=(255,255,255,120) if k=='light' else (255,255,255,34); s=(60,76,90,46) if k=='light' else (4,9,12,110)
    for t in range(6): d.line([(t,N),(t,t),(N,t)],fill=w); d.line([(N-1-t,0),(N-1-t,N-1-t),(0,N-1-t)],fill=s)
    i.alpha_composite(l); i.convert('RGB').resize((256,256),Image.LANCZOS).save(B+f'prism_{k}.png')
