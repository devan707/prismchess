import subprocess,sys,glob,numpy as np
for f in sys.argv[1:]:
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','quiet','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    n=1024; W=np.hanning(n); fr=[np.abs(np.fft.rfft(x[i:i+n]*W))**2 for i in range(0,len(x)-n,512)]
    out=[]
    for X in fr:
        k=X[4:].argmax()+4; out.append(f"{k*15.6:.0f}:{X[max(0,k-2):k+3].sum()/X.sum():.2f}")
    print(f.split('/')[-1],' '.join(out))
