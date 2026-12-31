# python3 from_canva.py folder_with_canva_pages out_folder : names the sharp Canva pages (1.png, 2.png ... or anything ending in the page number) the way size.py wants them
import sys,os,re,shutil
P=['princess','king','queen','brother','b1','b2','b3','b4','c1-window','c2-room','c3-courtyard','c4-raven','f3-fire','f5-wall','e-freed','e-end1','e-end2','r-start','r-shield','r-wizard','r-end','f4-closer','f6-embers','f7-mountain','g-start','g-rises','g-end','d-start','d-father','d-end','d-castle']
os.makedirs(sys.argv[2],exist_ok=True);got=set()
for f in os.listdir(sys.argv[1]):
    m=re.search(r'(\d+)\.png$',f)
    if m and 1<=int(m[1])<=len(P):shutil.copy(f'{sys.argv[1]}/{f}',f'{sys.argv[2]}/{P[int(m[1])-1]}.png');got.add(int(m[1]))
print(len(got),'of',len(P),'missing',[i+1 for i in range(len(P)) if i+1 not in got])
