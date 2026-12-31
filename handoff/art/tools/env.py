import sys,subprocess,numpy as np
def rd(f,sr=44100): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout,np.float32).copy()
if __name__=='__main__':
    for f in sys.argv[1:]:
        a=rd(f); w=882; e=np.array([np.sqrt((a[i:i+w]**2).mean()) for i in range(0,len(a),w)]); print(f,round(len(a)/44100,2),'peak',abs(a).max().round(2)); print('  20ms:',(e*100).round().astype(int).tolist())
        sp=np.abs(np.fft.rfft(a))**2; fr=np.fft.rfftfreq(len(a),1/44100); print('  centroid',round((sp*fr).sum()/sp.sum()),'below200',round(sp[fr<200].sum()/sp.sum(),2),'above4k',round(sp[fr>4000].sum()/sp.sum(),2))
