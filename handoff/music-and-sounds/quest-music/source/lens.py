import rooms
from engine import *
class Stop(Exception):pass
o=Score.line
def line(s,inst,seq,beat,vel=.5,arc=None,**k):
    t=sum(d for _,d in parse(seq));
    if abs((t/s.per)-round(t/s.per))>.02:print("  line at beat",beat,"lasts",round(t,2),seq[:40])
    if beat+t>s.beats+.05:print("  past the end",beat,t)
Score.line=line;Score.note=lambda *a,**k:None;Score.hit=lambda *a,**k:None;rooms.close=lambda *a,**k:None
for n,f in rooms.ALL.items():print(n);f()
