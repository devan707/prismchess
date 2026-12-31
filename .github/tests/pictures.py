"""Taps Accept on the box about new terms, in every way we could think of, and says whether the yes was saved."""
import asyncio, base64, hashlib, hmac, json, os, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright

env = dict(l.strip().split("=", 1) for l in open(".env") if "=" in l)
SECRET, URL, ANON = env["TEST_JWT_SECRET"], env["SUPABASE_URL"], env["SUPABASE_PUBLISHABLE_KEY"]
BASE = os.environ.get("BASE", "http://127.0.0.1:8191")

def sql(q):
    r = subprocess.run(["psql", "-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-Atc", q], capture_output=True, text=True, env={**os.environ, "PGPASSWORD": "postgres"})
    if r.returncode: print("SQL", r.stderr[:300])
    return r.stdout.strip()

def sign_in():
    q = urllib.request.Request(URL + "/auth/v1/token?grant_type=password", json.dumps({"email": "look-test@example.com", "password": "look-test-only-1"}).encode(), {"apikey": ANON, "content-type": "application/json"})
    return json.load(urllib.request.urlopen(q))

def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).rstrip(b"=").decode()
def expired(s):
    h, p, _ = s["access_token"].split("."); p = json.loads(base64.urlsafe_b64decode(p + "==="))
    p["exp"] = int(time.time()) - 3000; p["iat"] = p["exp"] - 3600
    m = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64(p)
    return {**s, "expires_at": p["exp"], "access_token": m + "." + base64.urlsafe_b64encode(hmac.new(SECRET.encode(), m.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()}

WATCH = """(()=>{const t0=performance.now();const L=window.__log=[];const say=(...a)=>L.push(Math.round(performance.now()-t0)+' '+a.join(' '));window.__say=say;
let had='';const look=()=>{const n=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map(d=>(d.querySelector('h2')||d).textContent.slice(0,30)+'/'+d.dataset.state).join(' + ');if(n!==had){say('BOXES:',n||'none');had=n}};
new MutationObserver(look).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});
const nm=e=>e&&e.tagName?e.tagName+'.'+(e.className.baseVal??e.className).toString().slice(0,30)+':'+(e.textContent||'').slice(0,20):String(e);
for(const k of ['pointerdown','click','focusin'])document.addEventListener(k,e=>say(k,nm(e.target)),true);
window.addEventListener('popstate',()=>say('popstate',location.pathname));})()"""

async def main():
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")

        async def run(name, *, old=False, admin=False, path="/", wait=0, slow=0, calm=False, before=None, tap=True, broken=None, after=None, had="2026-12-28"):
            me = sql("select id from auth.users where email='look-test@example.com'")
            sql(f"update profiles set tos_version='{had}', tos_accepted_at=now()-interval '2 days' where id='{me}'; delete from chests where user_id='{me}'; insert into chests(user_id,filled_on) values('{me}',current_date-2); delete from user_roles where user_id='{me}'")
            if admin: sql(f"insert into user_roles(user_id,role) values('{me}','admin') on conflict do nothing")
            s = sign_in(); s = expired(s) if old else s
            c = await b.new_context(viewport={"width": 412, "height": 840}, device_scale_factor=2, is_mobile=True, has_touch=True, reduced_motion="reduce" if calm else "no-preference",
                user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36")
            js = f"if(!localStorage.getItem('sb-127-auth-token'))localStorage.setItem('sb-127-auth-token',{json.dumps(json.dumps(s))});"
            await c.add_init_script(WATCH + ";try{" + js + "}catch(e){}")
            g = await c.new_page(); notes = []
            t0 = time.time()
            g.on("pageerror", lambda e: notes.append("PAGE ERROR " + str(e)[:200]))
            g.on("console", lambda m: notes.append(f"console.{m.type} {m.text[:200]}") if m.type == "error" and "WebSocket" not in m.text else None)
            async def answered(r):
                q = r.request
                try: body = q.post_data or ""
                except Exception: body = ""
                if "tos_version" in body:
                    try: said = (await r.text())[:300]
                    except Exception as e: said = "?" + str(e)[:80]
                    notes.append(f"{time.time()-t0:.1f}s SAVE {r.status} auth={'yes' if q.headers.get('authorization') else 'NO'} {said}")
                if "/token" in r.url: notes.append(f"{time.time()-t0:.1f}s refresh {r.status}")
            g.on("response", lambda r: asyncio.ensure_future(answered(r)))
            g.on("requestfailed", lambda q: notes.append("FAILED " + q.url[-80:] + " " + str(q.failure)) if "tos" in (q.post_data or "") else None)
            if broken:
                seen = []
                async def bad(route):
                    if "tos_version" not in (route.request.post_data or ""): return await route.fallback()
                    seen.append(1); notes.append(f"{time.time()-t0:.1f}s try {len(seen)}")
                    if broken == "never" or (broken == "hangs-once" and len(seen) == 1): return  # no answer, ever
                    if broken == "fails-once" and len(seen) == 1: return await route.abort("connectionreset")
                    if broken == "unknown-once" and len(seen) == 1: return await route.continue_(headers={**route.request.headers, "authorization": "Bearer " + expired(s)["access_token"]})
                    await route.continue_()
                await g.route(lambda u: "_serverFn" in u, bad)
            if slow:
                async def late(route): await asyncio.sleep(slow); await route.continue_()
                await g.route(lambda u: "_serverFn" in u or ":54321" in u, late)
            says = []
            try:
                await g.goto(BASE + path, wait_until="domcontentloaded")
                if before: await before(g, c, s)
                ok = g.get_by_role("button", name="Accept", exact=True)
                await ok.wait_for(state="visible", timeout=15000)
                await g.wait_for_timeout(wait)
                await g.screenshot(path=f"out/{name}-1.png")
                if tap is True:
                    r = await ok.bounding_box()
                    if not r: says.append("NO BUTTON ANYMORE")
                    else:
                        x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
                        says.append("under the finger: " + await g.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y);return e?e.tagName+':'+e.textContent.slice(0,30):'nothing'}", [x, y]))
                        await g.evaluate("__say('TAP')"); await g.touchscreen.tap(x, y)
                elif tap: await tap(g, c, ok)
                for _ in range(110):
                    if not await ok.count(): break
                    if await g.get_by_text("Couldn't save that").count(): says.append("COULDN'T SAVE SHOWN"); break
                    await g.wait_for_timeout(250)
                await g.wait_for_timeout(700)
                await g.screenshot(path=f"out/{name}-2.png")
                if after: await after(g, c, ok, says)
                await g.wait_for_timeout(1500)
                says.append("box " + ("STILL THERE" if await ok.count() else "gone"))
            except Exception as e: says.append("STOPPED " + str(e)[:200].replace("\n", " ")); await g.screenshot(path=f"out/{name}-x.png")
            v = sql(f"select tos_version from profiles where id='{me}'")
            print(f"\n### {name}: {'SAVED' if v == '2026-12-30' else 'NOT SAVED ' + v} | " + " | ".join(says), flush=True)
            for n in notes[:14]: print("   ", n)
            try: print("    page:", "\n          ".join((await g.evaluate("__log"))[-26:]), flush=True)
            except Exception: pass
            await c.close()

        # The server prepares each page the first time somebody asks for it.
        c = await b.new_context(); g = await c.new_page()
        for a in ("/", "/terms", "/more", "/lobby", "/"):
            try: await g.goto(BASE + a, wait_until="domcontentloaded", timeout=60000); await g.wait_for_timeout(5000)
            except Exception as e: print("SLOW", a, str(e)[:100])
        await c.close()
        await run("warm-up")

        async def away(g, c, ok, old=False, ms=1500):
            await g.evaluate("""()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'))}""")
            await g.wait_for_timeout(ms)
            if old:
                s = json.loads(await g.evaluate("localStorage.getItem('sb-127-auth-token')")); await g.evaluate("(v)=>localStorage.setItem('sb-127-auth-token',v)", json.dumps(expired(s)))
            await g.evaluate("""()=>{delete document.visibilityState;delete document.hidden;__say('BACK');document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))}""")
        async def press(g, ok):
            r = await ok.bounding_box()
            if not r: return await g.evaluate("__say('NO BUTTON')")
            await g.evaluate("__say('TAP')"); await g.touchscreen.tap(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
        def back(old, ms=0):
            async def f(g, c, ok): await away(g, c, ok, old); await g.wait_for_timeout(ms); await press(g, ok)
            return f
        async def twice(g, c, ok): await press(g, ok); await press(g, ok)
        async def reads(g, c, ok):
            async with c.expect_page() as n: await g.get_by_role("link", name="Terms", exact=True).first.tap()
            o = await n.value; await o.wait_for_timeout(5000); await o.screenshot(path="out/reads-other.png"); await g.bring_to_front(); await press(g, ok)
        async def bar(g, c, ok):
            t = g.locator("[data-sonner-toast]").first
            await t.wait_for(state="visible", timeout=15000); await g.wait_for_timeout(700); await g.screenshot(path="out/bar-up.png"); await press(g, ok)
        async def bar_tapped(g, c, ok):
            t = g.locator("[data-sonner-toast]").first
            await t.wait_for(state="visible", timeout=15000); await g.wait_for_timeout(700); r = await t.bounding_box(); await g.touchscreen.tap(r["x"] + 60, r["y"] + r["height"] / 2); await g.wait_for_timeout(1500); await press(g, ok)
        async def beside(g, c, ok): await g.touchscreen.tap(200, 790); await g.wait_for_timeout(1000); await press(g, ok) if await ok.count() else None
        async def offline(g, c, ok):
            await c.set_offline(True); await press(g, ok); await g.get_by_text("Couldn't save that").wait_for(timeout=15000); await c.set_offline(False); await g.wait_for_timeout(500); await press(g, ok); await g.wait_for_timeout(1500)
        async def again(g, c, ok, says):
            await g.reload(wait_until="domcontentloaded"); await g.wait_for_timeout(6000); says.append("after a reload: box " + ("there" if await ok.count() else "NOT there"))

        async def under(g, c, ok):
            r = await g.get_by_role("dialog").bounding_box(); await g.evaluate("__say('TAP right under the box')"); await g.touchscreen.tap(200, r["y"] + r["height"] + 8); await g.wait_for_timeout(1000)
            if await ok.count(): await press(g, ok)
        async def cross(g, c, ok): await g.get_by_role("button", name="Close", exact=True).tap()
        only = os.environ["PICTURES"].split()
        jobs = {
            "hangs-once": dict(broken="hangs-once"), "fails-once": dict(broken="fails-once"), "unknown-once": dict(broken="unknown-once"), "never": dict(broken="never"),
            "under-the-box": dict(tap=under, after=again), "cross": dict(tap=cross),
            "plain": {}, "plain-3s": dict(wait=3000), "slow-line": dict(slow=0.6), "admin": dict(admin=True), "admin-expired": dict(admin=True, old=True), "admin-expired-slow": dict(admin=True, old=True, slow=0.6),
            "expired": dict(old=True), "expired-slow": dict(old=True, slow=0.6), "expired-3s": dict(old=True, wait=3000), "calm": dict(calm=True),
            "away-back": dict(tap=back(False)), "away-back-late": dict(tap=back(False, 2500)), "away-expired-back": dict(tap=back(True)), "away-expired-back-slow": dict(tap=back(True), slow=0.6), "away-expired-back-late": dict(tap=back(True, 2500)),
            "twice": dict(tap=twice), "reads-terms": dict(tap=reads), "bar-up": dict(tap=bar), "bar-tapped": dict(tap=bar_tapped), "tap-beside": dict(tap=beside, after=again), "offline-then-on": dict(tap=offline),
            "from-more": dict(path="/more"), "from-lobby-admin": dict(path="/lobby", admin=True), "had-older": dict(had="2026-12-25"),
        }
        for n, k in jobs.items():
            if n in only or not set(only) & set(jobs): await run(n, **k)
        await b.close()
    print("done")
asyncio.run(main())
