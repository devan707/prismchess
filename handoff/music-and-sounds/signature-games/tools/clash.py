# Notes a half step apart that sound together for a while, from the written score.
import pickle,sys,collections
NM="C C# D Eb E F F# G G# A Bb B".split();n=lambda m:NM[int(m)%12]+str(int(m)//12-1)
for k in sys.argv[1:]:
    log,_=pickle.load(open(f"out/{k}.log","rb"));L=[];ring={"harp":2.5,"chime":2.5,"vib":3,"glock":1.5,"tbell":4}
    for b,d,m,i,v,h in log:L.append((b,b+(d if h else ring.get(i,.6)),int(m),i,v))
    L.sort();o=collections.OrderedDict()
    for x in range(len(L)):
        for y in range(x+1,len(L)):
            if L[y][0]>=L[x][1]:break
            ov=min(L[x][1],L[y][1])-L[y][0];iv=abs(L[x][2]-L[y][2])
            if iv in(1,13) and ov>=.75 and min(L[x][4],L[y][4])>.2:
                a,b=sorted((L[x],L[y]),key=lambda q:q[2]);o.setdefault((round(L[y][0],1),n(a[2]),a[3],n(b[2]),b[3]),round(ov,1))
    print(k,len(o));print("  "+"; ".join(f"{q[0]} {q[1]}({q[2]})/{q[3]}({q[4]}) {v}" for q,v in o.items())[:3800])
