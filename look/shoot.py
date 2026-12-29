import asyncio, json, os, re
from playwright.async_api import async_playwright
OUT = os.environ["OUT"]; notes = []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(q="?pale", w=390, c=None):
            c = c or await b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2)
            g = await c.new_page()
            g.on("pageerror", lambda e: notes.append("page error: " + str(e)[:300])); g.on("console", lambda m: notes.append("console: " + m.text[:300]) if m.type == "error" else None)
            await g.goto("http://localhost:5199/" + q); await g.locator('[aria-label="Change the Queen"], button:has-text("Queen")').first.wait_for(state="attached", timeout=40000); await g.wait_for_timeout(500); return g
        async def shot(g, n): await g.wait_for_timeout(900); await g.screenshot(path=f"{OUT}/{n}.jpg", type="jpeg", quality=70)
        async def tap(g, name, wait=900): await g.get_by_role("button", name=re.compile("^" + name)).first.click(timeout=8000); await g.wait_for_timeout(wait)
        js = lambda g, x: g.evaluate(x)
        toast = lambda g: js(g, "[...document.querySelectorAll('[data-sonner-toast]')].map(x => x.innerText).join(' | ')")
        looks = "JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('make:classic-8')||'{}').design?.art?.looks ?? {}).map(([k, l]) => [k, { ...l, white: l.white?.length, black: l.black?.length }])))"
        wide = lambda g: js(g, "document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('[role=dialog]')].some(d => d.scrollWidth > d.clientWidth)")
        async def draw(g, piece, words):
            await tap(g, f"Change the {piece}"); await tap(g, "Have the Wizard draw it"); await g.get_by_label("What should it look like?").fill(words)
        async def part(name, go):
            try: await go()
            except Exception as e: notes.append(f"{name} STOPPED: " + str(e)[:400])
        async def queen():
            g = await page(); await tap(g, "Change the Queen"); await shot(g, "q1-menu"); await tap(g, "Have the Wizard draw it"); await shot(g, "q2-form")
            notes.append("draw button off while empty: " + str(await g.get_by_role("button", name=re.compile("^Draw it")).first.is_disabled()))
            await g.get_by_label("What should it look like?").fill("a phoenix"); await tap(g, "Draw it", 1800); await shot(g, "q3-drawn"); notes.append("asked " + await js(g, "JSON.stringify(asks.at(-1))"))
            await tap(g, "Not what I meant"); await g.get_by_label("What did I get wrong?").fill("Its wings should be spread wide"); await tap(g, "Draw it again for free", 1800); notes.append("again " + await js(g, "JSON.stringify(asks.at(-1).again)"))
            await tap(g, "Picture 1"); await shot(g, "q4-picked"); await tap(g, "Use this one"); await shot(g, "q5-editor"); await tap(g, "Use this picture", 1500); await shot(g, "q6-game"); notes.append("looks " + await js(g, looks))
            notes.append("others get " + await js(g, "sendIt()") + " sent " + await js(g, "JSON.stringify(sent)")); await js(g, "sendIt()"); notes.append(f"sent twice: {await js(g, 'sent.length')}")
            await tap(g, "Change the Queen"); notes.append("row: " + await g.get_by_role("button", name=re.compile("^Have the Wizard")).inner_text()); await tap(g, "Take the new look off"); notes.append("after taking it off " + await js(g, looks))
            g = await page(c=g.context); await tap(g, "Change the Queen"); await tap(g, "Have the Wizard draw it"); notes.append(f"after a reload, pictures: {await g.get_by_role('button', name=re.compile('^Picture')).count()}")
        async def king():
            g = await page(); await draw(g, "King", "an octopus"); await tap(g, "White \\+ Black"); await tap(g, "Draw it", 1800); await tap(g, "Picture 1"); await tap(g, "Draw it in Black", 2200); await shot(g, "k1-editor"); await tap(g, "Use this picture", 1500); await shot(g, "k2-game"); notes.append("king " + await js(g, looks)); notes.append("others get " + await js(g, "sendIt()") + " sent " + await js(g, "JSON.stringify(sent)"))
        async def closed():
            g = await page("?light"); await js(g, "slow = 4000"); await draw(g, "Knight", "made of blue ice"); await tap(g, "Draw it", 400); await tap(g, "Back"); notes.append("while he draws: " + await g.get_by_role("button", name=re.compile("^Have the Wizard")).inner_text())
            await tap(g, "Have the Wizard draw it"); notes.append(f"opened again while he draws, draw buttons: {await g.get_by_role('button', name=re.compile('^Draw it')).count()}, asks {await js(g, 'asks.length')}"); await shot(g, "n1-drawing"); await tap(g, "Back"); await g.keyboard.press("Escape"); await g.wait_for_timeout(4200)
            await tap(g, "Change the Knight"); notes.append("later: " + await g.get_by_role("button", name=re.compile("^Have the Wizard")).inner_text()); await tap(g, "Have the Wizard draw it"); await shot(g, "n2-drawn"); await tap(g, "Picture 1"); await tap(g, "Use this one"); await tap(g, "Use this picture", 1500); await shot(g, "n3-game")
            notes.append(f"redraw after coming back: {await js(g, 'Object.keys(localStorage).filter(k => k.startsWith(`wizard-redraw`)).join()')}")
        async def trouble():
            g = await page(); await draw(g, "Queen", "cool"); await tap(g, "Draw it"); await shot(g, "t1-asks"); await tap(g, "A dragon", 1800); notes.append("answer " + await js(g, "asks.at(-1).text"))
            await tap(g, "Draw two new ones"); await js(g, "no = 'lost'"); await tap(g, "Draw it", 1800); notes.append(f"lost: {await toast(g)}")
            g = await page("?light&left=10"); await tap(g, "Change the Queen"); await tap(g, "Have the Wizard draw it"); await shot(g, "t2-short")
        async def guest():
            g = await page("?light&guest"); await draw(g, "Queen", "a phoenix: red & gold"); await tap(g, "Draw it"); await shot(g, "g1-account"); await tap(g, "Sign up free"); notes.append("then " + str(await js(g, "Object.entries(localStorage).filter(([k, v]) => v.includes('draw:')).map(String).join()"))+ f" asks {await js(g, 'asks.length')}")
            g = await page("?light", c=g.context); await g.wait_for_timeout(1500); notes.append("back with an account: " + str(await g.get_by_label("What should it look like?").input_value())); await shot(g, "g2-back")
        async def narrow():
            for w in (360, 320, 1280):
                g = await page("?pale" , w); await tap(g, "Change the Queen"); a = await wide(g); await shot(g, f"m{w}"); await tap(g, "Have the Wizard draw it"); notes.append(f"{w} wider than the screen: {a} {await wide(g)}"); await shot(g, f"w{w}")
        async def before():
            g = await page(); await tap(g, "Change the Rook"); await tap(g, "Pick a new look"); await g.locator("[role=dialog] button").nth(8).click(); await g.wait_for_timeout(700); notes.append("gallery look " + await js(g, looks))
            await tap(g, "Change the Bishop"); await tap(g, "Change how it moves"); await shot(g, "b1-moves")
        await asyncio.gather(*[part(n, f) for n, f in (("queen", queen), ("king", king), ("closed", closed), ("trouble", trouble), ("guest", guest), ("narrow", narrow), ("before", before))])
        await b.close()
asyncio.run(main()); print(json.dumps(notes, indent=1))
