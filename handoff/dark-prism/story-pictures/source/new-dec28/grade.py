from PIL import Image,ImageFilter
import numpy as np
q=Image.open('/tmp/claude-tool-results/e3c20812-9ad5-5ad7-9c56-118eed3cd9f1/mcp-claude-in-chrome-blob-1798526827179-9kx88o-3e997e32.png').convert('RGB')
q=q.crop((2,3,978,1223));a=np.asarray(q).astype(float)
g=a.mean(2,keepdims=True)
b=(g+(a-g)*.72)*np.array([.60,.72,.86])          # the warm light is out: colder and darker
H,W=a.shape[:2];y,x=np.mgrid[0:H,0:W]
eye=np.exp(-(((x-366)/62)**2+((y-263)/34)**2)**1.5)[...,None]
warm=np.clip((a[...,2:3]-a[...,1:2])/40,0,1)       # violet only
m=eye*(.35+.65*warm)
o=np.clip(b*(1-m)+a*1.06*m,0,255).astype('uint8')
Image.fromarray(o).save('d-king-eyes.png')
