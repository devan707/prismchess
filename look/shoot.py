import asyncio, json, os, sys
from playwright.async_api import async_playwright
OUT=os.environ["OUT"]; WHEN=sys.argv[1]; BASE=f"http://127.0.0.1:{sys.argv[2]}"; D=f"/tmp/u/pics/{WHEN}"; os.makedirs(D,exist_ok=True)
S=json.load(open("/tmp/u/session.json")) if os.path.exists("/tmp/u/session.json") else None
PIECE=json.load(open("/tmp/u/seed.json"))["piece"] if os.path.exists("/tmp/u/seed.json") else "none"
START="/start?game=builtin%3Amenagerie-8"
# name: path, signed in, wide too, steps
async def tap(g,role,name,exact=True,last=False,ms=1500):
    l=g.get_by_role(role,name=name,exact=exact); await (l.last if last else l.first).click(timeout=12000); await g.wait_for_timeout(ms)
async def playing(g):
    await tap(g,"button","Play",last=True,ms=3000)
    k=g.get_by_text("Skip to the game",exact=True)
    if await k.count(): await k.first.click(); await g.wait_for_timeout(4000)
async def moved(g):
    await playing(g); await g.mouse.click(195,520)
    await g.wait_for_timeout(1200)
async def options(g): await playing(g); await tap(g,"button","Options")
async def resign(g): await options(g); await tap(g,"button","Resign",ms=1500)
async def over(g): await resign(g); await tap(g,"button","Resign",last=True,ms=5000)
async def look(g): await cards(g); await tap(g,"button","Pick a look",last=False)
async def wiz(g): await tap(g,"button","Ask the Wizard",exact=False)
async def chest(g): await g.locator("button[aria-label*='chest']").first.click(timeout=12000); await g.wait_for_timeout(1800)
async def change(g): await tap(g,"button","Change",exact=False)
async def feedback(g): await tap(g,"button","Give feedback",exact=False)
async def cards(g):
    await tap(g,"button","Build it yourself",exact=False,ms=1500); await tap(g,"button","Knight",exact=False,ms=1200)
async def tryit(g): await cards(g); await tap(g,"button","Try it",exact=False,ms=2500)
async def ability(g): await cards(g); await tap(g,"button","Add an ability",exact=False)
P={
 "home":("/",0,1,None),"home-in":("/",1,1,None),"play":("/lobby",0,1,None),"play-in":("/lobby",1,0,None),"create":("/create",0,1,None),"create-in":("/create",1,0,None),"community":("/discover",0,1,None),
 "games":("/discover?show=games",0,1,None),"pieces":("/pieces",0,1,None),"forum":("/forum",0,0,None),"more":("/more",0,0,None),"more-in":("/more",1,0,None),"help":("/help",0,0,None),"start":(START,0,1,None),
 "game":("/v/menagerie-8",0,1,None),"christmas":("/g/look-christmas",0,1,None),"siege":("/g/look-siege",0,0,None),"plain":("/g/look-plain",0,0,None),"piece":(f"/pieces/{PIECE}",0,0,None),"maker":("/pieces/new",1,1,None),
 "make":("/make",0,1,None),"learn":("/learn",0,0,None),"auth":("/auth",0,0,None),"about":("/about",0,0,None),"online":("/multiplayer",1,0,None),"chess":("/chess",0,1,None),"realm":("/realms/dark-prism",0,0,None),"quest":("/quests/dungeon-raid",0,0,None),
 "points":("/points",1,1,None),"badges":("/badges",1,0,None),"profile":("/profile",1,0,None),"friends":("/friends",1,0,None),"history":("/history",1,0,None),"messages":("/messages",1,0,None),"liked":("/liked",1,0,None),"newtopic":("/forum/new",1,0,None),"give":("/give",0,0,None),"notfound":("/nothing-here",0,0,None),
 "s-moved":(START,0,0,moved),"s-looks":(START,0,0,change),"s-playing":(START,0,1,playing),"s-options":(START,0,0,options),"s-resign":(START,0,0,resign),"s-over":(START,0,1,over),"s-chest":("/pieces/new",1,0,chest),"s-chest-out":("/pieces/new",0,0,chest),"s-maker":("/pieces/new",1,1,cards),"s-look":("/pieces/new",1,0,look),"s-wizard":("/pieces/new",1,0,wiz),"s-ability":("/pieces/new",1,0,ability),"s-try":("/pieces/new",1,0,tryit),"s-feedback":("/more",0,0,feedback),"s-reward":("/create",1,1,None),
}
AUDIT="""()=>{const out={};const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d',{willReadFrequently:true});const rgb=s=>{x.clearRect(0,0,1,1);x.fillStyle=s;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
const mix=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
const dark=new Set();for(const e of document.querySelectorAll('body *')){if(e.closest('#pc-loading'))continue;const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(s.visibility==='hidden'||r.width<4||r.height<4)continue;
 if(r.width>90&&r.height>70){const b=rgb(s.backgroundColor);if(b[3]>.6&&lum(b)<.12)dark.add((e.className.baseVal??e.className).toString().slice(0,90)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 const t=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');if(!t)continue;let o=1,layers=[],img=false;for(let p=e;p;p=p.parentElement){const q=getComputedStyle(p);o*=+q.opacity;if(q.backgroundImage!=='none'){img=true;break}const b=rgb(q.backgroundColor);if(b[3]>0)layers.push(b);if(b[3]===1)break}
 if(img||s.webkitTextFillColor==='rgba(0, 0, 0, 0)'||s.backgroundClip==='text')continue;let bg=[255,255,255];for(const l of layers.reverse())bg=mix(l,bg);const c=rgb(s.color);c[3]*=o;const f=mix(c,bg);const a=lum(f),b=lum(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const px=parseFloat(s.fontSize),big=px>=24||(px>=18.6&&+s.fontWeight>=700);if(k<(big?3:4.5)&&!e.closest('[disabled],[aria-disabled=true]'))out[t.slice(0,40)]=k.toFixed(2)}
return {low:out,dark:[...dark]}}"""
KEEP=("home","create","create-in","play","community","pieces","points","profile","more","s-playing","s-moved","s-chest","s-chest-out","s-maker")
for n in list(P):
    if n not in ("home","create","create-in"): P.pop(n)
async def peek(g): await g.locator("button[aria-label^='See how']").first.click(timeout=12000); await g.wait_for_timeout(1800)

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); sem=asyncio.Semaphore(3)
        async def ctx(theme,w,h,signed,extra=""):
            c=await b.new_context(viewport={"width":w,"height":h},reduced_motion="reduce",device_scale_factor=2 if w==390 else 1)
            js=("localStorage.setItem('play:theme','light');" if theme=="light" else "")+(f"localStorage.setItem({json.dumps(S['key'])},{json.dumps(json.dumps(S['session']))});" if signed and S else "")+extra
            await c.add_init_script("try{if(location.hostname==='127.0.0.1'){"+js+"}}catch(e){}"); return c
        async def ready(g,ms=60000):
            await g.wait_for_function("document.documentElement.hasAttribute('data-app-ready')",timeout=ms); await g.wait_for_timeout(600)
        # Warm up: the dev server builds each page the first time it's asked for.
        c=await ctx("dark",390,844,1); g=await c.new_page()
        for r in(1,2):
            for n in P:
                try: await g.goto(BASE+P[n][0],wait_until="domcontentloaded",timeout=60000); await ready(g,45000 if r==1 else 20000)
                except Exception as e:
                    if r==2: print("NOT READY",WHEN,n,str(e)[:120].replace("\n"," "))
        await c.close(); print(WHEN,"warm")
        async def one(n,theme,w,h):
            async with sem:
                path,signed,_,steps=P[n]; f=f"{n}-{theme}-{w}"
                extra=f"if(!sessionStorage.r){{sessionStorage.r=1;localStorage.setItem('pc:rewards',JSON.stringify({{who:{json.dumps(S['session']['user']['id'])},badges:[],level:{{from:1,to:2,points:120}},won:[{{what:'level:2',shards:50}}],size:100,gift:null}}))}}" if n=="s-reward" and S else ""
                try:
                    c=await ctx(theme,w,h,signed,extra); g=await c.new_page(); errs=[]; g.on("pageerror",lambda e:errs.append(str(e)[:160]))
                    await g.goto(BASE+path,wait_until="domcontentloaded"); await ready(g); await g.wait_for_timeout(2500)
                    if n=="s-reward": await g.wait_for_timeout(6000)
                    if steps:
                        try: await steps(g)
                        except Exception as e: print("STEP",f,str(e)[:140].replace("\n"," "))
                    H=await g.evaluate("document.documentElement.scrollHeight"); full=not n.startswith("s-")
                    if full:
                        for y in range(0,min(H,9000),600): await g.evaluate(f"scrollTo(0,{y})"); await g.wait_for_timeout(150)
                        await g.evaluate("scrollTo(0,0)"); await g.wait_for_timeout(500)
                    wide=await g.evaluate("document.documentElement.scrollWidth>innerWidth"); a=await g.evaluate(AUDIT) if theme=="light" else None
                    await g.screenshot(path=f"{D}/{f}.png",full_page=full); await c.close()
                    print(WHEN,f,H,"WIDER THAN SCREEN" if wide else "",errs[:2] or "",json.dumps(a) if a and(a["low"] or a["dark"]) else "")
                except Exception as e: print("STOPPED",WHEN,f,str(e)[:160].replace("\n"," "))
        jobs=[]
        for n,(path,signed,wide,steps) in P.items():
            jobs+=[(n,"dark",390,844)]
            if WHEN=="after" or n in("home","home-in","play","community","games","create","christmas","start","s-playing","points","profile"): jobs+=[(n,"light",390,844)]
            if wide and(WHEN=="after" or n in("home","play")): jobs+=[(n,"light",1280,850)]
            if n in("home","play","maker"): jobs+=[(n,"dark",1280,850)]
        await asyncio.gather(*[one(*j) for j in jobs])
        for n,w,h,k in(("home",390,844,3),("create",390,500,3),("home",360,500,3),("create",360,500,3),("home",1280,800,2)):   # what the screen shows first, sharp
            c=await b.new_context(viewport={"width":w,"height":h},reduced_motion="reduce",device_scale_factor=k); js="localStorage.setItem('play:theme','light');"+(f"localStorage.setItem({json.dumps(S['key'])},{json.dumps(json.dumps(S['session']))});" if P[n][1] and S else "")
            await c.add_init_script("try{if(location.hostname==='127.0.0.1'){"+js+"}}catch(e){}"); g=await c.new_page(); await g.goto(BASE+P[n][0],wait_until="domcontentloaded"); await ready(g); await g.wait_for_timeout(2500); await g.screenshot(path=f"{D}/hd-{n}-{w}.png"); await c.close()
        await b.close()
asyncio.run(main())
