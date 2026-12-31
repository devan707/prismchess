import sys
from engine import *
h=butter(2,(300,9000),"band",fs=SR,output="sos")
def t50(y):n=2205;y=y[:len(y)//n*n].reshape(-1,n);return 20*np.log10(np.sqrt((y**2).mean(1))+1e-9)
for k in sys.argv[1:]:
    z=np.load(f"out/{k}-stems.npz");a=t50(sosfilt(h,z["all"].astype(float)));o={}
    for q in z:
        if q=="all":continue
        b=t50(sosfilt(h,z[q].astype(float)));w=b>np.percentile(b[b>-150],95);o[q]=round(float(np.median((b-10*np.log10(np.maximum(10**(a/10)-10**(b/10),1e-9)))[w])),1)
    print(k,"loudest 5% against the rest then, dB:",o)
