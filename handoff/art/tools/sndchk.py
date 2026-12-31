import numpy as np,glob,os,sys
from env import rd
SR=44100
for f in sorted(glob.glob(sys.argv[1]+'/*.mp3')):
    a=rd(f); w=int(.03*SR); e=np.array([np.sqrt((a[i:i+w]**2).mean()) for i in range(0,len(a)-w,w)]); m=e.max(); F=np.abs(np.fft.rfft(a))**2; fr=np.fft.rfftfreq(len(a),1/SR)
    print(os.path.basename(f)[:-4].ljust(15),round(len(a)/SR,2),'pk',round(np.abs(a).max(),2),'db',round(20*np.log10(m),1),'>300Hz',round(F[fr>300].sum()/F.sum(),2),'>4k',round(F[fr>4000].sum()/F.sum(),2),''.join('.:-=+*#%@'[min(8,int(8.99*x/m))] for x in e))
