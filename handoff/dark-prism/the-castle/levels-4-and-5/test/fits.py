# does every line show whole? heights of the words panel at phone widths and text sizes: python3 fits.py
import re
from PIL import ImageFont
s=open('/home/user/throne/page/game.js').read(); B=[]
for n in ('OPENING','WAYUP','ROOFTOP','EDGE'):
    blk=s[s.index(f'const {n} = ['):]; blk=blk[:blk.index('\n];')]
    for l in blk.split('\n')[1:]:
        m=re.search(r'say: "([^"]+)"',l); B.append((n,'who:' in l,m.group(1)))
F=ImageFont.truetype('/home/user/castle/inter-latin-600-normal.ttf',200)
def lines(t,w,z):
    n,l=0,''
    for x in t.split():
        c=(l+' '+x).strip()
        if F.getlength(c)*z/200>w and l: n+=1;l=x
        else: l=c
    return n+1
def old(v,k,who,t):   # first version: 146 high, nothing more
    w=min(v-12,560); z=min(max(16,.045*v),20)*k; col=w-2-((127) if who else 0)-(48 if who else 68)
    return 2+16+(19*k+6 if who else 0)+lines(t,col,z)*z*1.3
def new(v,k,who,t):
    w=min(v-12,560); z=min(max(16,.041*v),20)*k; col=w-2-(min(max(92,.27*v),128)+1 if who else 0)-(48 if who else 68)
    return 2+16+(19*k+6 if who else 0)+lines(t,col,z)*z*1.3
print('first version, cut off:')
for v in (360,393,412):
    for k in (1,1.15,1.3,1.5):
        c=[t for n,h,t in B if n=='OPENING' and old(v,k,h,t)>146]; print(v,k,c)
print('now: panel and board, screen left for the page 620 and 760')
for v in (320,360,393,412):
    for k in (1,1.3,1.5,2):
        for n in ('OPENING','WAYUP','ROOFTOP','EDGE'):
            h=max(146,max(new(v,k,a,t) for m,a,t in B if m==n)); r=[]
            for H in (620,760):
                cap=max(146,H-230); r.append((round(min(v-12,(H-(14+52+min(h,cap)+8))*11/13)),'SCROLL' if h>cap else ''))
            print(v,k,n,round(h),r)
