"""Opens the game's pages in Chrome and photographs them.

PICTURES: "some", "all", names from PAGES, or addresses such as /forum/new.
COMPARE: if set, the same pages of that branch run on port 8192; each picture then shows old and new side by side.
"""
import asyncio, io, json, os, sys
from PIL import Image, ImageChops, ImageDraw
from playwright.async_api import async_playwright

COMPARE, WANT = os.environ.get("COMPARE", ""), os.environ["PICTURES"].split()
SESSION = json.load(open("/tmp/p/session.json")) if os.path.exists("/tmp/p/session.json") else None
START = "/start?game=builtin%3Amenagerie-8"


async def tap(g, name, exact=True, last=False, ms=1500):
    found = g.get_by_role("button", name=name, exact=exact)
    await (found.last if last else found.first).click(timeout=12000)
    await g.wait_for_timeout(ms)
async def playing(g):
    await tap(g, "Play", last=True, ms=3000)
    skip = g.get_by_text("Skip to the game", exact=True)
    if await skip.count(): await skip.first.click(); await g.wait_for_timeout(4000)
async def options(g): await playing(g); await tap(g, "Options")
async def resign(g): await options(g); await tap(g, "Resign")
async def over(g): await resign(g); await tap(g, "Resign", last=True, ms=5000)
async def looks(g): await tap(g, "Change", exact=False)
async def feedback(g): await tap(g, "Give feedback", exact=False)
async def build(g): await tap(g, "Build it yourself", exact=False); await tap(g, "Knight", exact=False)
async def tryit(g): await build(g); await tap(g, "Try it", exact=False, ms=2500)
async def ability(g): await build(g); await tap(g, "Add an ability", exact=False)
async def look(g): await build(g); await tap(g, "Pick a look")
async def wizard(g): await tap(g, "Ask the Wizard", exact=False)
async def chest(g): await g.locator("button[aria-label*='chest']").first.click(timeout=12000); await g.wait_for_timeout(1800)

async def frame(g, id):
    await g.evaluate("()=>localStorage.setItem('pc:questWins',JSON.stringify(['the-escape','the-road','the-gate'].map(quest=>({quest,level:'easy',moves:[]}))))")
    await g.reload(wait_until="domcontentloaded"); await g.wait_for_timeout(6000)
    for _ in range(40):
        for x in g.frames:
            if x != g.main_frame and await x.evaluate("typeof HOST !== 'undefined'"): return x
        await g.wait_for_timeout(500)
LISTS = """(which)=>{const T=TALES,out=[];const add=(n,c,gone=[])=>out.push([n,cardsFor(c,gone)]);
 if(which==='escape'){const e=T['the-escape'],r=T['the-road'];add('escape freed',e.freed);add('escape won',e.won);for(const k in r)add('road '+k,r[k]);add('campfire',T.campfire)}
 else{const g=T['the-gate'],d=T['dungeon-raid'];add('beginning',T.beginning);for(const k in g)add('gate '+k,g[k]);add('gate won, warrior gone',g.won,['warrior']);for(const k in d)add('raid '+k,d[k]);add('raid fell, princess gone',d.fell,['princess'])}
 window.LISTS=out;return out.map(([n,c])=>[n,c.flatMap(x=>x.lines).length])}"""
def cards(id, which):
    async def run(g):
        f = await frame(g, id); w = g.viewport_size["width"]; h = g.viewport_size["height"]; shots = []
        for n, (name, many) in enumerate(await f.evaluate(LISTS, which)):
            tops = set(); boxes = set()
            for k in range(many):
                await f.evaluate("""([n,k])=>{const s=document.getElementById('scene');s.className='telling';s.hidden=false;tellTale(s,LISTS[n][1],{art:HOST.art,calm:true,from:k,names:LISTS[n][0]==='beginning'?TALES.beginning.names:undefined});clearTimeout.call}""", [n, k])
                await f.evaluate("()=>Promise.all([...document.querySelectorAll('#scene img')].filter(i=>i.src).map(i=>i.decode().catch(()=>{})))"); await g.wait_for_timeout(120)
                m = await f.evaluate("""()=>{const b=document.querySelector('.st-words'),d=b.querySelector('div'),p=d.querySelector('p,h2'),i=b.querySelector('img'),r=b.getBoundingClientRect(),v=document.querySelector('.st-pics').getBoundingClientRect();return {top:Math.round(r.top),h:Math.round(r.height),left:p?Math.round(p.getBoundingClientRect().left):null,face:i.hidden?null:i.src.split('/').pop().slice(0,18),over:b.scrollHeight>b.clientHeight+1||r.bottom>innerHeight||r.top<0,pic:Math.round(v.height),full:Math.round(v.width*1.5),say:p?p.textContent.slice(0,40):''}}""")
                tops.add((m["top"], m["h"], m["pic"])); 
                if m["over"]: print("CUT OFF", w, name, m, flush=True)
                shots.append(Image.open(io.BytesIO(await g.screenshot(type="jpeg", quality=80))).convert("RGB"))
            print(w, h, name, "lines", many, "box top/height, picture height:", sorted(tops), "full", m["full"], "MOVES" if len(tops) > 1 else "", flush=True)
        s = 250 / w; tw, th = 250, int(h * s); cols = 8
        for part in range(0, len(shots), cols * 2):
            sub = shots[part:part + cols * 2]; o = Image.new("RGB", (cols * (tw + 6), 2 * (th + 6)), (120, 120, 130))
            for i, im in enumerate(sub): o.paste(im.resize((tw, th)), ((i % cols) * (tw + 6), (i // cols) * (th + 6)))
            o.save(f"out/sheet-{which}-{w}-{part // (cols * 2)}.jpg", quality=80)
    return run
def one(id, tale, k):
    async def run(g):
        f = await frame(g, id)
        await f.evaluate("([t,k])=>{const s=document.getElementById('scene');s.className='telling';s.hidden=false;const c=t==='campfire'?TALES.campfire:TALES[HOST.quest][t];tellTale(s,cardsFor(c),{art:HOST.art,calm:true,from:k})}", [tale, k])
        await g.evaluate("document.activeElement?.blur()"); await f.evaluate("document.activeElement?.blur()"); await g.wait_for_timeout(1500)
    return run
CARDS = {"one-freed": ("/quests/the-escape", 0, one("the-escape", "freed", 1)), "one-start": ("/quests/the-road", 0, one("the-road", "start", 0)), "one-late": ("/quests/the-road", 0, one("the-road", "late", 0)), "one-late2": ("/quests/the-road", 0, one("the-road", "late", 1)), "cards-escape": ("/quests/the-escape", 0, cards("the-escape", "escape")), "cards-gate": ("/quests/the-gate", 0, cards("the-gate", "gate"))}

# name: address, needs a signed-in player, what to tap first
PAGES = {
    "home": ("/", 0, None), "play": ("/lobby", 0, None), "create": ("/create", 0, None), "community": ("/discover", 0, None),
    "games": ("/discover?show=games", 0, None), "pieces": ("/pieces", 0, None), "forum": ("/forum", 0, None), "more": ("/more", 0, None),
    "help": ("/help", 0, None), "about": ("/about", 0, None), "auth": ("/auth", 0, None), "learn": ("/learn", 0, None),
    "chess": ("/chess", 0, None), "make": ("/make", 0, None), "maker": ("/pieces/new", 0, None), "game": ("/v/menagerie-8", 0, None),
    "start": (START, 0, None), "realm": ("/realms/dark-prism", 0, None), "quest": ("/quests/dungeon-raid", 0, None), "give": ("/give", 0, None),
    "notfound": ("/nothing-here", 0, None),
    "playing": (START, 0, playing), "options": (START, 0, options), "resign": (START, 0, resign), "over": (START, 0, over), "looks": (START, 0, looks),
    "feedback": ("/more", 0, feedback), "maker-build": ("/pieces/new", 0, build), "maker-try": ("/pieces/new", 0, tryit),
    "maker-ability": ("/pieces/new", 0, ability), "maker-look": ("/pieces/new", 0, look), "maker-wizard": ("/pieces/new", 0, wizard), "chest": ("/pieces/new", 0, chest),
    "home-in": ("/", 1, None), "play-in": ("/lobby", 1, None), "create-in": ("/create", 1, None), "more-in": ("/more", 1, None), "online": ("/multiplayer", 1, None),
    "points": ("/points", 1, None), "badges": ("/badges", 1, None), "profile": ("/profile", 1, None), "friends": ("/friends", 1, None),
    "history": ("/history", 1, None), "messages": ("/messages", 1, None), "liked": ("/liked", 1, None), "newtopic": ("/forum/new", 1, None),
    "maker-in": ("/pieces/new", 1, None), "chest-in": ("/pieces/new", 1, chest),
}
PAGES.update(CARDS)
SOME = ["one-freed", "one-start", "one-late"] or ["home", "play", "create", "pieces", "start", "playing", "maker"]
SIZES = [("short", 640, 330, 1), ("phone", 390, 800, 2), ("sideways", 844, 390, 1)]

# In light mode: words that are hard to read, and big dark patches.
AUDIT = """()=>{const out={};const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d',{willReadFrequently:true});const rgb=s=>{x.clearRect(0,0,1,1);x.fillStyle=s;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
const mix=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
const dark=new Set();for(const e of document.querySelectorAll('body *')){if(e.closest('#pc-loading'))continue;const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(s.visibility==='hidden'||r.width<4||r.height<4)continue;
 if(r.width>90&&r.height>70){const b=rgb(s.backgroundColor);if(b[3]>.6&&lum(b)<.12)dark.add((e.className.baseVal??e.className).toString().slice(0,90)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
 const t=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');if(!t)continue;let o=1,layers=[],img=false;for(let p=e;p;p=p.parentElement){const q=getComputedStyle(p);o*=+q.opacity;if(q.backgroundImage!=='none'){img=true;break}const b=rgb(q.backgroundColor);if(b[3]>0)layers.push(b);if(b[3]===1)break}
 if(img||s.webkitTextFillColor==='rgba(0, 0, 0, 0)'||s.backgroundClip==='text')continue;let bg=[255,255,255];for(const l of layers.reverse())bg=mix(l,bg);const c=rgb(s.color);c[3]*=o;const f=mix(c,bg);const a=lum(f),b=lum(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);const px=parseFloat(s.fontSize),big=px>=24||(px>=18.6&&+s.fontWeight>=700);if(k<(big?3:4.5)&&!e.closest('[disabled],[aria-disabled=true]'))out[t.slice(0,40)]=k.toFixed(2)}
return {'hard to read':out,'dark patches':[...dark]}}"""


def pick():
    names = {"some": SOME, "all": list(PAGES)}.get(WANT[0], WANT)
    jobs = []
    for n in names:
        if n.startswith("/"): jobs.append((n.strip("/").replace("/", "-").split("?")[0] or "home", (n, 0, None)))
        elif n not in PAGES: sys.exit(f"No page called {n}. There are: {' '.join(PAGES)}, or give an address that starts with /")
        elif PAGES[n][1] and not SESSION: print("LEFT OUT", n, "needs a signed-in player: run it with the test database")
        else: jobs.append((n, PAGES[n]))
    return jobs


def side_by_side(old, new):
    a, b = (Image.open(io.BytesIO(x)).convert("RGB") for x in (old, new))
    h = min(a.height, b.height)
    diff = ImageChops.difference(a.crop((0, 0, a.width, h)), b.crop((0, 0, b.width, h))).convert("L").point(lambda v: 255 * (v > 12))
    part = 100 * diff.histogram()[255] / (diff.width * diff.height)
    says = "SAME" if part == 0 and a.height == b.height else f"{part:.2f}% differs" + ("" if a.height == b.height else f", height {a.height} -> {b.height}")
    o = Image.new("RGB", (a.width + b.width + 24, max(a.height, b.height) + 40), (120, 120, 130))
    ImageDraw.Draw(o).text((8, 12), f"OLD ({COMPARE})", fill="white"); ImageDraw.Draw(o).text((a.width + 32, 12), "NEW", fill="white")
    o.paste(a, (0, 40)); o.paste(b, (a.width + 24, 40)); buf = io.BytesIO(); o.save(buf, "JPEG", quality=82)
    return buf.getvalue(), says


async def main():
    jobs, bad, line = pick(), 0, asyncio.Semaphore(4)
    ports = [8192, 8191] if COMPARE else [8191]
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")

        async def context(theme, w, h, scale, signed):
            c = await b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", device_scale_factor=scale)
            js = f"localStorage.setItem('play:theme',{json.dumps(theme)});" if theme == "light" else ""
            if signed: js += f"localStorage.setItem({json.dumps(SESSION['key'])},{json.dumps(json.dumps(SESSION['session']))});"
            await c.add_init_script("try{" + js + "}catch(e){}")
            return c

        async def ready(g, ms):
            await g.wait_for_function("document.documentElement.hasAttribute('data-app-ready')", timeout=ms)
            await g.wait_for_timeout(600)

        async def warm(port):  # the server prepares each page the first time somebody asks for it
            c = await context("dark", 390, 844, 1, False); g = await c.new_page()
            for again in (0, 1):
                for a in dict.fromkeys(j[1][0] for j in jobs):
                    try: await g.goto(f"http://127.0.0.1:{port}{a}", wait_until="domcontentloaded", timeout=60000); await ready(g, 45000)
                    except Exception as e: again and print("SLOW", port, a, str(e)[:120].replace("\n", " "))
            await c.close()
        await asyncio.gather(*map(warm, ports)); print("pages warmed up", flush=True)

        async def shot(port, page, theme, w, h, scale):
            address, signed, steps = page; notes = []
            c = await context(theme, w, h, scale, signed)
            try:
                g = await c.new_page(); g.on("pageerror", lambda e: notes.append("PAGE ERROR " + str(e)[:160]))
                await g.goto(f"http://127.0.0.1:{port}{address}", wait_until="domcontentloaded"); await ready(g, 60000); await g.wait_for_timeout(2000)
                if steps:
                    try: await steps(g)
                    except Exception as e: notes.append("COULDN'T TAP " + str(e)[:140].replace("\n", " "))
                else:  # pictures further down load when they come into view
                    for y in range(0, min(await g.evaluate("document.documentElement.scrollHeight"), 9000), 600): await g.evaluate(f"scrollTo(0,{y})"); await g.wait_for_timeout(120)
                    await g.evaluate("scrollTo(0,0)"); await g.wait_for_timeout(400)
                if await g.evaluate("document.documentElement.scrollWidth>innerWidth"): notes.append("WIDER THAN THE SCREEN")
                if theme == "light":
                    a = {k: v for k, v in (await g.evaluate(AUDIT)).items() if v}
                    if a: notes.append(json.dumps(a))
                return await g.screenshot(full_page=not steps, type="jpeg", quality=82), notes
            finally: await c.close()

        async def one(name, page, size, theme):
            nonlocal bad
            async with line:
                f = f"{name}-{size[0]}-{theme}"
                try:
                    shots = [await shot(port, page, theme, *size[1:]) for port in ports]
                    pic, notes = shots[-1]
                    if COMPARE: pic, says = side_by_side(shots[0][0], pic); notes = [says] + notes
                    open(f"out/{f}.jpg", "wb").write(pic)
                    if any(n.startswith(("PAGE ERROR", "COULDN'T")) for n in notes): bad += 1
                    print(f, *notes, sep="  ", flush=True)
                except Exception as e: bad += 1; print("FAILED", f, str(e)[:200].replace("\n", " "), flush=True)
        await asyncio.gather(*[one(n, page, s, t) for n, page in jobs for s in SIZES for t in ("dark",)])
        await b.close()
    print("done,", f"{bad} with a problem" if bad else "no problems")
    sys.exit(1 if bad else 0)
asyncio.run(main())
