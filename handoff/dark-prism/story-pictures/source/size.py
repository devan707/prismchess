# python3 size.py folder_with_pngs : sizes every picture for the game, name.webp 1080x1350 and name-720.webp 720x900
import sys,os;from PIL import Image,ImageFilter
N={'princess2':'portrait-princess','king':'portrait-king','queen':'portrait-queen','brother':'portrait-brother','b1':'begin-video-1-prisms','b2':'begin-video-2-day-and-night','b3':'begin-video-3-dragon','b4':'begin-video-4-gate','b5':'begin-video-5-trust','c1-window':'begin-1-window','c2-room':'begin-2-brothers-room','c3-courtyard':'begin-3-courtyard','c3a-queen':'begin-3a-queen','c3b-princess':'begin-3b-princess','c3c-warrior':'begin-3c-warrior','c3d-ride':'begin-3d-ride','c4-raven':'begin-4-raven','c5a-hawk':'begin-5a-hawk','c5b-hawk':'begin-5b-hawk','e-freed':'escape-princess-freed','e-end1':'escape-end-1','e-end2':'escape-end-2-hound','r-start':'road-start','r-shield':'road-shield','r-wizard':'road-wizard','r-end':'road-end','r-shield-back':'road-shield-back','r-bridge-gone':'road-bridge-gone','r-torch-dead':'road-torch-dead','f3-fire':'campfire-3-fire','f4-closer':'campfire-4-closer','f5-wall':'campfire-5-wall','f6-embers':'campfire-6-embers','f7-mountain':'campfire-7-mountain','f8-camp':'campfire-8-camp','g-start':'gate-start','g-rises':'gate-gets-up','g-end':'gate-end','d-start':'raid-start','d-fall':'raid-fall','d-fall-alone':'raid-fall-alone','d-fall-still':'raid-fall-still','d-fall-still-alone':'raid-fall-still-alone','d-father':'raid-father','d-end':'raid-end','d-king-eyes-open':'raid-king-eyes-open','d-castle':'castle-to-be-continued','l-room':'look-room','l-gate1':'look-gate-1','l-gate2':'look-gate-2','l-gate3':'look-gate-3','l-turning-before':'look-turning-before','l-turning':'look-turning','l-lich-king':'look-lich-king'}
O=os.path.dirname(os.path.abspath(__file__))+'/../for-the-game/';t=0
for a,b in N.items():
    p=f'{sys.argv[1]}/{a}.png'
    if not os.path.exists(p):print('missing',a);continue
    q=Image.open(p).convert('RGB');small=q.width<1000
    for w,s in((1080,''),(720,'-720')):
        r=q.resize((w,w*5//4),Image.LANCZOS)
        if small:r=r.filter(ImageFilter.UnsharpMask(1.6,60,2))
        r.save(f'{O}{b}{s}.webp',quality=80,method=6);t+=os.path.getsize(f'{O}{b}{s}.webp')
print(len(N),'pictures',round(t/1e6,2),'MB')
