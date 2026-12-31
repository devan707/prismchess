"""Only for the weekly chest: puts the made-up player's chest into a state, then photographs a page. NEVER merge this."""
import asyncio, json, subprocess, sys
from playwright.async_api import async_playwright
S = json.load(open("/tmp/p/session.json")); ME = S["session"]["user"]["id"]
GIFT = "10000000-0000-4000-8000-00000000000a"
def q(sql):
    r = subprocess.run(["psql", "-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAtc", sql.replace("ME", f"'{ME}'")], capture_output=True, text=True)
    if r.returncode: print("SQL", r.stderr[:300], flush=True)
    return r.stdout
def chest(daily, extra=225, size=100, days=None, community=9493, had=False):
    q(f"select open_chest(ME); select chest_told(ME); update community_chest set shards={community}, low={community < 2500} where one; update shard_packs set told=true where user_id=ME;"
      f"update chests set size={size}, daily={size}, extra={extra} where user_id=ME; update chests set daily={daily}, extra={extra} where user_id=ME;"
      + (f"update chests set fills_at=now()+interval '{days} days', had_part={had} where user_id=ME;" if days is not None else "") + "update chests set came=0 where user_id=ME")
full = lambda: chest(100)
run = lambda: chest(62, days=4.3)
few = lambda: chest(3, extra=0, days=2.2)
low = lambda: chest(35, days=-0.1, community=800, had=True)
silver = lambda: chest(96, size=150, days=5.1)
def came(): run(); q("update chests set fills_at=now() where user_id=ME; select fill_due_chests()")
def gift(cents, kind="null", starts="false"):
    def go():
        q("delete from gifts where true; delete from weekly_gifts where true"); run()
        q(f"select take_gift('{GIFT}', ME, 'cs_1', 'pi_1', {kind}, {starts}, {cents}, true, false, 80)")
    return go
async def sheet(g): await g.locator("button:has-text('Your chest')").first.click(timeout=12000); await g.wait_for_timeout(1500)
async def sheet_down(g): await sheet(g); await g.get_by_text("All prices, and how to get more").scroll_into_view_if_needed(); await g.wait_for_timeout(500)
async def home_card(g): await g.locator("h2:has-text('Community chest')").first.scroll_into_view_if_needed(); await g.wait_for_timeout(900)
async def visitor_sheet(g): await g.locator("button:has-text('Community chest')").first.click(timeout=12000); await g.wait_for_timeout(1500)
async def bell(g): await g.locator("button[aria-label^='Notifications']").first.click(timeout=12000); await g.wait_for_timeout(1200)
async def bar(g): await g.wait_for_selector("text=/shards/", timeout=9000); await g.wait_for_timeout(300)
async def five(g): await g.get_by_role("button", name="$5", exact=False).first.click(); await g.wait_for_timeout(500)
async def fifty_weekly(g): await g.get_by_role("button", name="Every week", exact=True).click(); await g.get_by_role("button", name="$50", exact=False).first.click(); await g.wait_for_timeout(500)
async def wizard(g): await g.get_by_role("button", name="Ask the Wizard", exact=False).first.click(timeout=12000); await g.wait_for_timeout(1500)
async def to_gifts(g): await g.evaluate("document.getElementById('gifts').scrollIntoView()"); await g.wait_for_timeout(500)
async def to_notices(g): await g.get_by_text("Gameplay events").first.scroll_into_view_if_needed(); await g.wait_for_timeout(500)
none = lambda: None
def no_gifts(f): return lambda: (q("delete from gifts where true"), f())
# name, state, address, signed in, steps, whole page
SHOTS = [
    ("home-visitor", none, "/", 0, home_card, 0), ("sheet-visitor", none, "/create", 0, visitor_sheet, 0),
    ("create-running", run, "/create", 1, None, 0), ("create-full", full, "/create", 1, None, 0), ("sheet-running", run, "/create", 1, sheet, 0), ("sheet-down", run, "/create", 1, sheet_down, 0),
    ("sheet-full", full, "/create", 1, sheet, 0), ("sheet-low", low, "/create", 1, sheet, 0), ("sheet-silver", silver, "/create", 1, sheet, 0),
    ("points", run, "/points", 1, None, 1), ("wizard-few", few, "/pieces/new", 1, wizard, 0), ("bell", came, "/", 1, bell, 0), ("home-came", came, "/create", 1, bar, 0),
    ("give-15", no_gifts(run), "/give", 1, None, 1), ("give-5", no_gifts(run), "/give", 1, five, 1), ("give-50-weekly", no_gifts(run), "/give", 1, fifty_weekly, 1),
    ("thanks-15", gift(1500), f"/give?thanks={GIFT}", 1, None, 1), ("thanks-5", gift(500), f"/give?thanks={GIFT}", 1, None, 1),
    ("terms", none, "/terms", 0, to_gifts, 0), ("notices", run, "/profile", 1, to_notices, 0),
]
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        for size, theme, only in (("phone", "dark", None), ("phone", "light", {"sheet-running", "give-15", "create-running"}), ("computer", "dark", {"give-15", "points", "create-running"})):
            w, h, k = (390, 844, 2) if size == "phone" else (1280, 850, 1)
            for name, state, address, signed, steps, whole in SHOTS:
                if only and name not in only: continue
                state(); notes = []
                c = await b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce", device_scale_factor=k, timezone_id="America/Los_Angeles")
                js = f"localStorage.setItem('play:theme','light');" if theme == "light" else ""
                js += f"localStorage.setItem('pc:gift','{GIFT}');" if name.startswith("thanks") else ""
                if signed: js += f"localStorage.setItem({json.dumps(S['key'])},{json.dumps(json.dumps(S['session']))});"
                await c.add_init_script("try{" + js + "}catch(e){}")
                g = await c.new_page(); g.on("pageerror", lambda e: notes.append("PAGE ERROR " + str(e)[:200]))
                try:
                    for again in range(2 if size == "phone" and theme == "dark" else 1):
                        await g.goto("http://127.0.0.1:8191" + address, wait_until="domcontentloaded", timeout=60000)
                        await g.wait_for_function("document.documentElement.hasAttribute('data-app-ready')", timeout=60000)
                        if not again and name == "home-came": break
                        await g.wait_for_timeout(2500)
                    for name_ in ("Not now", "Continue"):
                        x = g.get_by_role("button", name=name_, exact=True)
                        if await x.count():
                            await x.first.click(); await g.wait_for_timeout(1500)
                    if steps: await steps(g)
                    if name == "home-came":
                        for i in range(4): await g.screenshot(path=f"out/{name}-{i}.jpg", type="jpeg", quality=82); await g.wait_for_timeout(700)
                    if await g.evaluate("document.documentElement.scrollWidth>innerWidth"): notes.append("WIDER THAN THE SCREEN")
                except Exception as e: bad += 1; notes.append("COULDN'T " + str(e)[:200].replace("\n", " "))
                await g.screenshot(path=f"out/{name}-{size}-{theme}.jpg", full_page=bool(whole), type="jpeg", quality=82)
                print(name, size, theme, *notes, flush=True); await c.close()
        await b.close()
    sys.exit(1 if bad else 0)
asyncio.run(main())
